export function sanitizeFilename(raw: string): string {
  let name=raw.replace(/\0/g,'').trim().split(/[\\/]/).pop() || '';
  name=name.replace(/\.\./g,'_').replace(/[^a-zA-Z0-9._\-\p{L}]/gu,'_').replace(/^\.+/,'');
  if(!name)return 'recovered_payload.bin';
  if(name.length>255){const dot=name.lastIndexOf('.');const ext=dot>0&&name.length-dot<10?name.slice(dot):'';name=name.slice(0,255-ext.length)+ext;}
  return name;
}
/** Exact v3 framing, matching CapacityCalculator and ReedSolomonCodec. */
export function requiredEnvelopeBytes(bytes: number, filename = '', fecMode = 1): number {
  const encrypted=bytes+new TextEncoder().encode(filename ? sanitizeFilename(filename) : '').length+24;
  if(fecMode===0)return 44+encrypted;
  const parity=fecMode===2?32:16;
  return 44+6+encrypted+Math.ceil(encrypted/(255-parity))*(parity+2);
}
export function evaluateCarrier(width:number,height:number,payloadBytes:number,filename='',strategy=2,fecMode=1,partitions=1){
  const spatial = Math.floor(width * height * 3 / 8);
  const total = strategy === 3
    ? (spatial < 44 || width < 8 || height < 8 ? 0 : 44 + Math.floor(Math.floor(width / 8) * Math.floor(height / 8) / 2))
    : spatial;
  const raw=Math.floor(total/partitions);
  let low=0,high=raw;
  while(low<high){const mid=Math.ceil((low+high)/2);if(requiredEnvelopeBytes(mid,filename,fecMode)<=raw)low=mid;else high=mid-1;}
  const required=requiredEnvelopeBytes(payloadBytes,filename,fecMode);
  return {raw,usable:low,required,fits:required<=raw,utilization:raw?100*required/raw:0};
}
