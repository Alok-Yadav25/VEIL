import type { StudioMode } from '../features/studio/StudioWorkspace';
const views = new Set(['overview','studio','compare','security','history','faq','learn','analyzer','inspector','bitplane','sharding','provenance','settings']);
export function parseRoute(pathname: string): { view: string; mode: StudioMode } {
  const path=pathname.replace(/^\/+|\/+$/g,'').toLowerCase();
  if(path==='extract')return {view:'studio',mode:'extract'};
  if(path==='hide')return {view:'studio',mode:'hide'};
  return {view:views.has(path)?path:'overview',mode:'hide'};
}
