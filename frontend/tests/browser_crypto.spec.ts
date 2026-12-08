import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const carrier=path.resolve('tests/fixtures/test_carrier.png');
test('browser-only text stays local and interoperates with backend extraction',async({page})=>{
 await page.goto('/studio');
 const uploads:string[]=[];page.on('request',req=>{if(req.method()==='POST'&&req.url().includes('/api/'))uploads.push(req.url());});
 await page.getByRole('checkbox',{name:'Process in browser only'}).check();
 await page.locator('input[type=file]').first().setInputFiles(carrier);
 await page.getByRole('button',{name:'Configure Payload ↗',exact:true}).click();
 await page.getByPlaceholder('Enter the confidential message to conceal inside the image pixels...').fill('Browser secret ✓');
 await page.getByPlaceholder('Passphrase...', {exact:true}).fill('browser password');
 await page.getByPlaceholder('Confirm passphrase...', {exact:true}).fill('browser password');
 await page.getByRole('button',{name:'Encrypt & Embed Payload',exact:true}).click();
 await expect(page.getByText('Embedding Completed',{exact:true})).toBeVisible();
 expect(uploads).toEqual([]);
 const promise=page.waitForEvent('download');await page.getByRole('button',{name:'Download Encoded Image',exact:true}).click();
 const download=await promise;const buffer=await readFile((await download.path())!);
 const response=await page.request.post('/api/v1/steganography/extract',{multipart:{
  image:{name:'browser.png',mimeType:'image/png',buffer},password:'browser password'}});
 expect(response.ok()).toBe(true);expect((await response.json()).recoveredText).toBe('Browser secret ✓');
});
test('WebCrypto verifies real PNG output and local Ed25519 without API calls',async({page})=>{
 await page.goto('/studio');
 const result=await page.evaluate(async()=>{
  const engine=await import('/src/utils/offlineStegoEngine.ts');
  const provenance=await import('/src/utils/provenance.ts');
  const bytes=await(await fetch('/samples/cyber_mesh.jpg')).blob();
  const file=new File([bytes],'photo.jpg',{type:'image/jpeg'});
  const encoded=await engine.offlineEncodeText(file,'Unicode 你好 ✓','passphrase');
  const png=new File([encoded.blob],'encoded.png',{type:'image/png'});
  const recovered=await engine.offlineExtractText(png,'passphrase');
  let wrong=false;try{await engine.offlineExtractText(png,'wrong');}catch{wrong=true;}
  const keys=await provenance.generateProvenanceKeyPair();
  const manifest=await provenance.signProvenanceImage(png,keys.privateKeyBase64,keys.publicKeyBase64,'Alice');
  const verification=await provenance.verifyProvenanceImage(png,keys.publicKeyBase64,manifest.signatureBase64,manifest.timestamp,'Alice',manifest.imageSha256);
  return {text:recovered.text,wrong,verified:verification.verified};
 });
 expect(result).toEqual({text:'Unicode 你好 ✓',wrong:true,verified:true});
});
test('advanced file options, dual fallback and new threshold shares work over HTTP',async({page})=>{
 await page.goto('/studio');
 const base64=(await readFile(carrier)).toString('base64');
 const result=await page.evaluate(async(base64)=>{
  const {api}=await import('/src/services/api.ts');
  const image=new File([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],'carrier.png',{type:'image/png'});
  const file=new File([new Uint8Array([0,1,2,255])],'secret.bin');
  const encoded=await api.encodeFileBinary(image,file,'file password',1,2);
  const bitmap=await createImageBitmap(encoded.blob);const canvas=document.createElement('canvas');
  canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d')!;ctx.drawImage(bitmap,0,0);bitmap.close();
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;const header=new Uint8Array(44);
  for(let bit=0;bit<352;bit++){const pos=Math.floor(bit/3)*4+bit%3;header[bit>>>3]|=(data[pos]&1)<<(7-(bit&7));}
  const recoveredFile=await api.extractPayload(new File([encoded.blob],'file.png',{type:'image/png'}),'file password');
  const dual=await api.encodeDual(image,'Primary','primary password','Decoy','decoy password',1);
  const dualBytes=Uint8Array.from(atob(dual.encodedImageBase64.split(',').pop()!),c=>c.charCodeAt(0));
  const dualImage=new File([dualBytes],'dual.png',{type:'image/png'});
  const primary=await api.extractPayload(dualImage,'primary password');
  const decoy=await api.extractPayload(dualImage,'decoy password');
  const split=await api.splitSecret([image,image],'Threshold secret',2,'share password',2,1);
  const images=split.shares.map(s=>new File([Uint8Array.from(atob(s.base64Image.split(',').pop()!),c=>c.charCodeAt(0))],s.filename,{type:'image/png'}));
  const combined=await api.combineShares(images,'share password');
  const history=await api.getHistory();
  return {strategy:header[5],fec:header[6],file:recoveredFile.recoveredFileBase64,
    primary:primary.recoveredText,decoy:decoy.recoveredText,combined:combined.recoveredText,
    noDuplicateImageField:!('encodedPngBytes' in split.shares[0]),failedRecords:history.items.filter(i=>i.status==='FAILED').length};
 },base64);
 expect(result).toEqual({strategy:1,fec:2,file:'AAEC/w==',primary:'Primary',decoy:'Decoy',
   combined:'Threshold secret',noDuplicateImageField:true,failedRecords:0});
});
