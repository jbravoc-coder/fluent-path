import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createClient, type Session } from '@supabase/supabase-js'

export interface User { name:string; email:string; plan:'free'|'pro' }
interface AuthState { user:User|null; guest:boolean; ready:boolean; continueAsGuest:()=>Promise<void>; signOut:()=>Promise<void> }
// Preserve only a local data migration hint; old demo identity is never trusted as a session.
export const legacyLocalEmail:string|undefined=(()=>{try{const saved=JSON.parse(localStorage.getItem('mini.auth')||'null');const email=saved?.state?.user?.email;return typeof email==='string'?email:undefined}catch{return undefined}})()
const url=import.meta.env.VITE_SUPABASE_URL as string|undefined
const key=import.meta.env.VITE_SUPABASE_ANON_KEY as string|undefined
export const authConfigured=Boolean(url&&key)
export const authClient=authConfigured?createClient(url!,key!,{auth:{flowType:'pkce',detectSessionInUrl:true,persistSession:true,autoRefreshToken:true}}):null
export const useAuth=create<AuthState>()(persist((set)=>({
 user:null,guest:false,ready:!authClient,
 continueAsGuest:async()=>{if(authClient&&useAuth.getState().user){const {error}=await authClient.auth.signOut();if(error)throw error}set({guest:true,user:null})},
 signOut:async()=>{if(authClient){const {error}=await authClient.auth.signOut();if(error)throw error}set({user:null,guest:false})},
}),{name:'mini.auth',version:2,partialize:(state)=>({guest:state.guest}),migrate:(old)=>({guest:Boolean((old as {guest?:boolean})?.guest),user:null,ready:!authClient})}))
function applySession(session:Session|null){const u=session?.user;const email=u?.email;if(!u||!email){useAuth.setState({user:null,ready:true});return}useAuth.setState({user:{email,name:String(u.user_metadata.full_name||u.user_metadata.name||email.split('@')[0]),plan:'free'},guest:false,ready:true})}
if(authClient){authClient.auth.onAuthStateChange((_event,session)=>{applySession(session)})}
export const useSession=()=>{const user=useAuth(s=>s.user);const guest=useAuth(s=>s.guest);const ready=useAuth(s=>s.ready);return {user,guest,ready,signedIn:Boolean(user)}}
