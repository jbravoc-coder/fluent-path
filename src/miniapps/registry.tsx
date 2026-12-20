import { lazy, Suspense, type ComponentType } from 'react'

// Each vertical owns its screens, rules and storage behind a single entry point.
const modules:Record<string,ComponentType>={'speed-reader':lazy(()=>import('./speed-reader/SpeedReader')),dictation:lazy(()=>import('./dictation/Dictation'))}
export function ReactMiniApp({id}:{id:string}){const Component=modules[id];return Component?<Suspense fallback={<div className="gate">Abriendo aplicación…</div>}><Component/></Suspense>:<div className="gate">Esta app aún no está disponible.</div>}
export const hasReactMiniApp=(id:string)=>Boolean(modules[id])
