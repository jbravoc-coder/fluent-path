import assert from 'node:assert/strict'
import { build } from 'esbuild'
const storage=new Map([['mini.auth',JSON.stringify({state:{user:{name:'Demo',email:'anterior@example.test',plan:'free'},guest:false},version:0})]])
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};globalThis.window={localStorage:globalThis.localStorage}
const bundled=await build({entryPoints:['src/state/auth.ts'],bundle:true,write:false,platform:'node',format:'esm',define:{'import.meta.env.VITE_SUPABASE_URL':'undefined','import.meta.env.VITE_SUPABASE_ANON_KEY':'undefined'}})
const {useAuth,legacyLocalEmail,authConfigured}=await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`)
assert.equal(legacyLocalEmail,'anterior@example.test');assert.equal(authConfigured,false);assert.equal(useAuth.getState().user,null);assert.equal(useAuth.getState().ready,true)
await useAuth.getState().continueAsGuest();assert.equal(useAuth.getState().guest,true);assert.equal(useAuth.getState().user,null)
await useAuth.getState().signOut();assert.equal(useAuth.getState().guest,false)
console.log('Mini: sesión de demostración invalidada y modo invitado verificados.')
