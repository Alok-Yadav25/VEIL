import { webcrypto } from 'node:crypto';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseRoute } from '../app/routes';
import { evaluateCarrier, requiredEnvelopeBytes } from '../utils/capacity';
import { decryptOfflineEnvelope, encryptOfflineEnvelope } from '../utils/offlineStegoEngine';
import { generateProvenanceKeyPair, signProvenanceImage, verifyProvenanceImage } from '../utils/provenance';
beforeAll(()=>{vi.stubGlobal('crypto',webcrypto);});
describe('offline authenticated framing',()=>{
 it('round trips Unicode and rejects a wrong key or changed header',async()=>{
   const encoded=await encryptOfflineEnvelope('A secret ✓ 你好','correct password');
   expect((await decryptOfflineEnvelope(encoded,'correct password')).text).toBe('A secret ✓ 你好');
   expect(encoded[4]).toBe(3);expect(encoded[5]).toBe(1);expect(encoded[6]).toBe(0);
   await expect(decryptOfflineEnvelope(encoded,'incorrect password')).rejects.toThrow();
   encoded[11]^=1;
   await expect(decryptOfflineEnvelope(encoded,'correct password')).rejects.toThrow();
 });
 it('rejects an impossible length before allocating ciphertext',async()=>{
   const encoded=await encryptOfflineEnvelope('secret','password');
   new DataView(encoded.buffer).setUint32(40,0x7fffffff,false);
   await expect(decryptOfflineEnvelope(encoded,'password')).rejects.toThrow('length');
 });
});
it('uses exact FEC capacity boundaries',()=>{
 expect(evaluateCarrier(8,8,1,'',3,0).raw).toBe(0);
 for(const strategy of [1,2,3])for(const mode of [0,1,2]){
  const info=evaluateCarrier(512,512,1,'name.bin',strategy,mode);
  expect(requiredEnvelopeBytes(info.usable,'name.bin',mode)).toBeLessThanOrEqual(info.raw);
  expect(requiredEnvelopeBytes(info.usable+1,'name.bin',mode)).toBeGreaterThan(info.raw);
 }
});
it('preserves direct extraction routing and canonical fallback',()=>{
 expect(parseRoute('/extract')).toEqual({view:'studio',mode:'extract'});
 expect(parseRoute('/hide/')).toEqual({view:'studio',mode:'hide'});
 expect(parseRoute('/unknown')).toEqual({view:'overview',mode:'hide'});
});
it('signs exact file bytes locally and rejects tampering and mismatched keys',async()=>{
 const keys=await generateProvenanceKeyPair();
 const data=new TextEncoder().encode('file bytes');
 // jsdom File lacks arrayBuffer; use the same minimal readable interface for WebCrypto.
 const file={size:data.length,arrayBuffer:async()=>data.buffer} as File;
 const manifest=await signProvenanceImage(file,keys.privateKeyBase64,keys.publicKeyBase64,'Alice');
 expect((await verifyProvenanceImage(file,keys.publicKeyBase64,manifest.signatureBase64,manifest.timestamp,'Alice',manifest.imageSha256)).verified).toBe(true);
 expect((await verifyProvenanceImage(file,keys.publicKeyBase64,manifest.signatureBase64,manifest.timestamp,'Bob')).verified).toBe(false);
 const other=await generateProvenanceKeyPair();
 await expect(signProvenanceImage(file,keys.privateKeyBase64,other.publicKeyBase64)).rejects.toThrow('match');
});
