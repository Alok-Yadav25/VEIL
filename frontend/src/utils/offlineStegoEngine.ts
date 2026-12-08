/** Browser-only v3 sequential/PBKDF2 engine. No network requests. Backend compatible. */
export interface OfflineEncodeResult {
  blob: Blob; width: number; height: number; payloadBytes: number;
  capacityBytes: number; psnr: number; mse: number;
}
export interface OfflineExtractResult { text: string; payloadBytes: number }
const HEADER_BYTES = 44;
const MAX_PIXELS = 4194304;
const MAGIC = [0x56, 0x45, 0x49, 0x4c];

async function deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  if (!password) throw new Error('A passphrase is required');
  const bytes = new TextEncoder().encode(password);
  try {
    const material = await crypto.subtle.importKey('raw', bytes, 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salt as BufferSource,
      iterations: 100000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  } finally { bytes.fill(0); }
}

/** Exported independently of Canvas so framing/authentication has real regression coverage. */
export async function encryptOfflineEnvelope(message: string, password: string): Promise<Uint8Array> {
  const content = new TextEncoder().encode(message);
  if (!content.length || content.length > 10485760) throw new Error('Payload must contain between 1 byte and 10 MiB');
  const plaintext = new Uint8Array(8 + content.length);
  plaintext[0] = 1; plaintext[1] = 1;
  new DataView(plaintext.buffer).setUint32(4, content.length, false);
  plaintext.set(content, 8);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const header = new Uint8Array(HEADER_BYTES);
  header.set(MAGIC); header[4] = 3; header[5] = 1; header[6] = 0;
  header[7] = 1; header[8] = 1; header[9] = 1; header[10] = 16;
  header.set(salt, 11); header[27] = 12; header.set(nonce, 28);
  // Finalize the complete AAD BEFORE encryption. GCM always appends a 16-byte tag.
  new DataView(header.buffer).setUint32(40, plaintext.length + 16, false);
  try {
    const key = await deriveKey(password, salt);
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce, additionalData: header }, key, plaintext));
    const envelope = new Uint8Array(header.length + ciphertext.length);
    envelope.set(header); envelope.set(ciphertext, header.length);
    return envelope;
  } finally { plaintext.fill(0); content.fill(0); }
}

export async function decryptOfflineEnvelope(envelope: Uint8Array, password: string): Promise<OfflineExtractResult> {
  if (envelope.length < HEADER_BYTES + 24 || MAGIC.some((b,i) => envelope[i] !== b))
    throw new Error('No valid VEIL envelope found');
  if (envelope[4] !== 3 || envelope[5] !== 1 || envelope[6] !== 0 || envelope[7] !== 1 ||
      envelope[8] !== 1 || envelope[9] !== 1 || envelope[10] !== 16 || envelope[27] !== 12)
    throw new Error('Browser mode supports v3 sequential text with PBKDF2 and no FEC. Use backend mode for other carriers.');
  const size = new DataView(envelope.buffer, envelope.byteOffset, envelope.byteLength).getUint32(40, false);
  if (size < 24 || size !== envelope.length - HEADER_BYTES) throw new Error('Invalid payload length');
  const header = envelope.slice(0, HEADER_BYTES);
  const key = await deriveKey(password, header.slice(11,27));
  let plaintext: Uint8Array;
  try {
    plaintext = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',
      iv:header.slice(28,40), additionalData:header}, key, envelope.slice(HEADER_BYTES)));
  } catch { throw new Error('Decryption failed: incorrect password or damaged payload'); }
  try {
    const view = new DataView(plaintext.buffer);
    if (plaintext[0] !== 1 || plaintext[1] !== 1 || view.getUint16(2,false) !== 0 || view.getUint32(4,false) !== plaintext.length-8)
      throw new Error('Invalid plaintext framing');
    return {text:new TextDecoder('utf-8',{fatal:true}).decode(plaintext.subarray(8)),payloadBytes:plaintext.length-8};
  } finally { plaintext.fill(0); }
}

async function raster(file: File) {
  // A bitmap can be decoded before Canvas allocation; enforce pixel limits immediately.
  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) throw new Error('Image exceeds the 4,194,304 pixel budget');
    const canvas = document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw new Error('Canvas unavailable');
    ctx.drawImage(bitmap,0,0);
    return {canvas,ctx,image:ctx.getImageData(0,0,canvas.width,canvas.height)};
  } finally { bitmap.close(); }
}
function readBytes(data: Uint8ClampedArray, start: number, length: number): Uint8Array {
  const capacity=Math.floor(data.length/4*3/8);
  if(start<0 || length<0 || start+length>capacity)throw new Error('Payload exceeds carrier capacity');
  const bytes=new Uint8Array(length);
  for(let bit=0;bit<length*8;bit++) {
    const channel=start*8+bit; const pos=Math.floor(channel/3)*4+channel%3;
    bytes[bit>>>3] |= (data[pos]&1) << (7-(bit&7));
  }
  return bytes;
}
export async function offlineEncodeText(file:File,message:string,password:string):Promise<OfflineEncodeResult> {
  const {canvas,ctx,image}=await raster(file);
  // Canvas may discard RGB under transparent pixels during PNG encoding.
  for(let i=3;i<image.data.length;i+=4)if(image.data[i]!==255)
    throw new Error('Browser embedding requires an opaque image. Use backend mode for transparent carriers.');
  const envelope=await encryptOfflineEnvelope(message,password);
  const capacity=Math.floor(canvas.width*canvas.height*3/8);
  if(envelope.length>capacity)throw new Error('Payload exceeds carrier capacity');
  let squared=0;
  for(let bit=0;bit<envelope.length*8;bit++) {
    const pos=Math.floor(bit/3)*4+bit%3;
    const value=(image.data[pos]&254)|((envelope[bit>>>3]>>>(7-(bit&7)))&1);
    squared+=(image.data[pos]-value)**2;image.data[pos]=value;
  }
  ctx.putImageData(image,0,0);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('PNG encoding failed')),'image/png'));
  // Verify the actual saved PNG, not merely the mutable Canvas buffer.
  const recovered=await offlineExtractText(new File([blob],'verified.png',{type:'image/png'}),password);
  if(recovered.text!==message)throw new Error('PNG recoverability verification failed');
  const mse=squared/(canvas.width*canvas.height*3);
  return {blob,width:canvas.width,height:canvas.height,
    payloadBytes:new TextEncoder().encode(message).length,capacityBytes:capacity,mse,
    psnr:mse===0?Infinity:10*Math.log10(255**2/mse)};
}
export async function offlineExtractText(file:File,password:string):Promise<OfflineExtractResult> {
  const {image}=await raster(file);
  const header=readBytes(image.data,0,HEADER_BYTES);
  if(MAGIC.some((b,i)=>header[i]!==b))throw new Error('No valid VEIL envelope found');
  const size=new DataView(header.buffer).getUint32(40,false);
  return decryptOfflineEnvelope(readBytes(image.data,0,HEADER_BYTES+size),password);
}
