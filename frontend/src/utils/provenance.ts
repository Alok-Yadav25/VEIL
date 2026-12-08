import type { ProvenanceKeyPair, ProvenanceManifest, ProvenanceVerificationResult } from '../types';
const marker='VEIL-PROVENANCE-V1';
const notice='Verifies exact file bytes and the supplied signing key. Does not establish camera origin, human identity, or absence of synthetic content. Keys and files stay in this browser.';
const encode=(bytes:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode=(value:string)=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const canonical=(hash:string,timestamp:string,attribution:string)=>new TextEncoder().encode(`${marker}\nIMAGE-SHA256:${hash.toLowerCase()}\nTIMESTAMP:${timestamp}\nATTRIBUTION:${attribution.trim()}\n`);
async function hash(file:File){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');}
export async function generateProvenanceKeyPair():Promise<ProvenanceKeyPair>{
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']) as CryptoKeyPair;
  return {publicKeyBase64:encode(await crypto.subtle.exportKey('spki',pair.publicKey)),
    privateKeyBase64:encode(await crypto.subtle.exportKey('pkcs8',pair.privateKey)),algorithm:'Ed25519'};
}
export async function signProvenanceImage(file:File,privateKey:string,publicKey:string,attribution='Anonymous Creator'):Promise<ProvenanceManifest>{
  attribution=attribution.trim()||'Anonymous Creator';
  const imageSha256=await hash(file),timestamp=new Date().toISOString();
  const bytes=decode(privateKey);
  try {
    const key=await crypto.subtle.importKey('pkcs8',bytes,'Ed25519',false,['sign']);
    const verifier=await crypto.subtle.importKey('spki',decode(publicKey),'Ed25519',false,['verify']);
    const statement=canonical(imageSha256,timestamp,attribution);
    const signature=await crypto.subtle.sign('Ed25519',key,statement);
    if(!await crypto.subtle.verify('Ed25519',verifier,signature,statement))throw new Error('Public and private keys do not match');
    return {version:marker,attribution,timestamp,imageSha256,imageSizeBytes:file.size,
      publicKeyBase64:publicKey,signatureBase64:encode(signature),honestyNotice:notice};
  } finally { bytes.fill(0); }
}
export async function verifyProvenanceImage(file:File,publicKey:string,signature:string,timestamp:string,attribution='Anonymous Creator',expectedHash?:string):Promise<ProvenanceVerificationResult>{
  const actual=await hash(file);
  const key=await crypto.subtle.importKey('spki',decode(publicKey),'Ed25519',false,['verify']);
  const valid=await crypto.subtle.verify('Ed25519',key,decode(signature),canonical(actual,timestamp,attribution));
  const verified=valid&&(!expectedHash||expectedHash.toLowerCase()===actual);
  return {verified,status:verified?'AUTHENTIC_AND_VERIFIED':'SIGNATURE_INVALID_OR_TAMPERED',attribution,signedTimestamp:timestamp,
    expectedSha256:expectedHash||null,actualSha256:actual,publicKeyBase64:publicKey,
    message:verified?'Signature verified for these exact file bytes.':'Signature or expected file hash does not match.',honestyNotice:notice};
}
