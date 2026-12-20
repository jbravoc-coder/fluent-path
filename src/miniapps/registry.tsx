import { lazy, Suspense, type ComponentType } from 'react'

// Each vertical owns its screens, rules and storage behind a single entry point.
const modules:Record<string,ComponentType>={'speed-reader':lazy(()=>import('./speed-reader/SpeedReader')),dictation:lazy(()=>import('./dictation/Dictation')),pomodoro:lazy(()=>import('./pomodoro/Pomodoro')),tasks:lazy(()=>import('./tasks/Tasks')),translator:lazy(()=>import('./translator/Translator')),'sentence-practice':lazy(()=>import('./sentence-practice/SentencePractice'))}
export function ReactMiniApp({id}:{id:string}){const Component=modules[id];return Component?<Suspense fallback={<div className="gate">Opening app…</div>}><Component/></Suspense>:<div className="gate">This app is not available yet.</div>}
export const hasReactMiniApp=(id:string)=>Boolean(modules[id])
