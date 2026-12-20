import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useSession } from '../state/auth'
export default function AuthCallback(){
 const {ready,signedIn}=useSession();const navigate=useNavigate();const [failed,setFailed]=useState(false)
 useEffect(()=>{const query=new URLSearchParams(window.location.search);const hash=new URLSearchParams(window.location.hash.slice(1));if(query.has('error')||hash.has('error')){setFailed(true);return}if(ready&&signedIn){const next=sessionStorage.getItem('mini.auth.next')||'/home';sessionStorage.removeItem('mini.auth.next');navigate(next.startsWith('/')&&!next.startsWith('//')?next:'/home',{replace:true})}else if(ready&&!signedIn)setFailed(true)},[ready,signedIn,navigate])
 return <main className="screen"><h1>{failed?'No se pudo completar el acceso':'Completando acceso…'}</h1><p className="note">{failed?'Vuelve a intentarlo desde el inicio de sesión.':'Espera mientras verificamos tu sesión.'}</p>{failed&&<Link className="btn" to="/login">Volver a iniciar sesión</Link>}</main>
}
