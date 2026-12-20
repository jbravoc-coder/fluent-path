import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { indexedDB, IDBKeyRange } from 'fake-indexeddb'

globalThis.indexedDB=indexedDB;globalThis.IDBKeyRange=IDBKeyRange
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)}
globalThis.FileReader=class {readAsDataURL(blob){blob.arrayBuffer().then(bytes=>{this.result=`data:${blob.type};base64,${Buffer.from(bytes).toString('base64')}`;this.onload?.()}).catch(e=>{this.error=e;this.onerror?.()})}}
const bundled=await build({entryPoints:['src/features/backup/backup.ts'],bundle:true,write:false,platform:'node',format:'esm'})
const {createBackup,parseBackup,restoreBackup}=await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`)
localStorage.setItem('mini.library',JSON.stringify({state:{installed:['cartera'],startupApp:'cartera'},version:1}))
localStorage.setItem('mini.auth','DO NOT EXPORT')
localStorage.setItem('englishLabReadAloudPrefs', JSON.stringify({engine:'local',lang:'Spanish'}))
localStorage.setItem('englishLabReadAloudHistory', JSON.stringify([{title:'Story',accuracy:95}]))
const cartera={business:'Tienda',customers:[],credits:[]};localStorage.setItem('mini.cartera.v1:guest',JSON.stringify(cartera))
let backup=await createBackup();assert.equal(backup.format,'mini-backup');assert.equal(backup.cartera,JSON.stringify(cartera));assert.ok(!('mini.auth' in backup.local));assert.equal(backup.reader,null);assert.equal(JSON.parse(backup.local.englishLabReadAloudHistory)[0].accuracy,95)
await assert.rejects(async()=>parseBackup(JSON.stringify({...backup,local:{'mini.auth':'secret'}})))
const open=indexedDB.open('EnglishLabSpeedReader',2);open.onupgradeneeded=()=>{open.result.createObjectStore('readings',{keyPath:'id'});open.result.createObjectStore('audio',{keyPath:'id'})};const db=await new Promise((resolve,reject)=>{open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error)})
await new Promise((resolve,reject)=>{const tx=db.transaction(['readings','audio'],'readwrite');tx.objectStore('readings').put({id:'r1',title:'Lectura',hasAudio:true});tx.objectStore('audio').put({id:'r1',blob:new Blob(['audio'],{type:'audio/wav'})});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close()
backup=await createBackup();const parsed=parseBackup(JSON.stringify(backup));
const projectionBundle=await build({entryPoints:['src/features/backup/projection.ts'],bundle:true,write:false,platform:'node',format:'esm'})
const {projectBackup}=await import(`data:text/javascript;base64,${Buffer.from(projectionBundle.outputFiles[0].text).toString('base64')}`)
assert.equal(JSON.parse(projectBackup(parsed).local.englishLabReadAloudHistory)[0].title,'Story')
assert.equal(parsed.reader.readings[0].title,'Lectura');assert.match(parsed.reader.audio[0].blob.__miniBlob,/^data:audio\/wav;base64,/)
await new Promise((resolve,reject)=>{const r=indexedDB.deleteDatabase('EnglishLabSpeedReader');r.onsuccess=resolve;r.onerror=()=>reject(r.error)})
storage.clear();await restoreBackup(parsed);assert.equal(localStorage.getItem('mini.cartera.v1:device'),JSON.stringify(cartera));assert.equal(JSON.parse(localStorage.getItem('englishLabReadAloudPrefs')).engine,'local');assert.equal(JSON.parse(localStorage.getItem('englishLabReadAloudHistory'))[0].title,'Story');assert.equal(JSON.parse(localStorage.getItem('mini.library')).state.startupApp,'cartera')
const restored=indexedDB.open('EnglishLabSpeedReader',2);const db2=await new Promise((resolve,reject)=>{restored.onsuccess=()=>resolve(restored.result);restored.onerror=()=>reject(restored.error)})
const rec=await new Promise((resolve,reject)=>{const req=db2.transaction('audio').objectStore('audio').get('r1');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});assert.equal(await rec.blob.text(),'audio');db2.close()
console.log('Mini: respaldo local y biblioteca IndexedDB verificados.')
