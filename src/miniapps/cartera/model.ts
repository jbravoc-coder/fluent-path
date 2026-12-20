export type Customer = { id:string; name:string; phone:string; notes:string; archived:boolean }
export type Movement = { id:string; kind:'charge'|'payment'; amount:number; date:string; note:string; voidReason?:string }
export type Installment = { date:string; amount:number }
export type LoanPlan = { frequency:'daily'|'weekly'|'biweekly'|'monthly'; months:number|null; count:number; round:boolean; days:number[]; start:string }
export type Credit = { id:string; customerId:string; title:string; type:'individual'|'account'|'loan'; status:'open'|'closed'|'cancelled'; opened:string; due:string; principal:number; interest:number; fees:{name:string; amount:number}[]; installments:Installment[]; plan?:LoanPlan; movements:Movement[] }
export type Data = { customers:Customer[]; credits:Credit[]; business:string }
export const emptyData:Data = { customers:[], credits:[], business:'Mi negocio' }
export const uid=()=>crypto.randomUUID()
export const today=()=>new Date().toLocaleDateString('en-CA')
export const cents=(s:string|number)=>Math.round(Number(s)*100)
export const money=(n:number)=>`C$${(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}`
export const chronological=(movements:Movement[])=>movements.map((movement,index)=>({movement,index})).sort((a,b)=>a.movement.date.localeCompare(b.movement.date)||a.index-b.index).map(x=>x.movement)
export const balance=(c:Credit)=>c.movements.reduce((v,m)=>v+(m.voidReason?0:m.kind==='charge'?m.amount:-m.amount),0)
export const customerBalance=(data:Data,id:string)=>data.credits.filter(c=>c.customerId===id&&c.status==='open').reduce((v,c)=>v+balance(c),0)
export const typeName=(c:Credit)=>c.type==='individual'?'Crédito individual':c.type==='account'?'Cuenta corriente':c.installments.length?'Préstamo con cuotas':'Préstamo'
export const statusName=(s:Credit['status'])=>({open:'Abierto',closed:'Cerrado',cancelled:'Cancelado'})[s]
export const dateLabel=(s:string)=>s?new Date(s+'T12:00:00').toLocaleDateString('es-NI',{day:'numeric',month:'short',year:'numeric'}):'—'
function dateAdd(date:string, days:number){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return d.toLocaleDateString('en-CA')}
function addMonth(date:string, n:number){const d=new Date(date+'T12:00:00');const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));return d.toLocaleDateString('en-CA')}
export function schedule(total:number,opened:string,frequency:string,count:number,round:boolean,days:number[],start:string):Installment[]{
 if(!Number.isInteger(count)||count<1||count>600) throw Error('Ingresa entre 1 y 600 cuotas.')
 if(frequency==='daily'&&!days.length) throw Error('Selecciona al menos un día de cobro.')
 let regular=round?Math.round(total/count/100)*100:Math.floor(total/count)
 if(regular<1 || total-regular*(count-1)<(round?100:1)) throw Error('El monto no permite crear estas cuotas con el redondeo seleccionado.')
 let next=start||dateAdd(opened,1)
 return Array.from({length:count},(_,i)=>{let date:string
  if(frequency==='daily'){while(!days.includes(new Date(next+'T12:00:00').getDay())) next=dateAdd(next,1);date=next;next=dateAdd(next,1)}
  else if(frequency==='monthly') date=addMonth(opened,i+1)
  else date=dateAdd(opened,(frequency==='weekly'?7:14)*(i+1))
  return {date,amount:i===count-1?total-regular*(count-1):regular}
 })
}
export function allocations(c:Credit){let paid=chronological(c.movements).filter(m=>m.kind==='payment'&&!m.voidReason).reduce((s,m)=>s+m.amount,0);return c.installments.map(i=>{const applied=Math.min(i.amount,paid);paid-=applied;return {...i,paid:applied,remaining:i.amount-applied}})}
export function paymentBreakdown(c:Credit, movement:Movement){let preceding=0;const all=chronological(c.movements).filter(m=>m.kind==='payment'&&!m.voidReason);for(const m of all){if(m.id===movement.id)break;preceding+=m.amount}let remaining=movement.amount;return c.installments.map((i,index)=>{const already=Math.min(i.amount,preceding);preceding-=already;const applied=Math.min(i.amount-already,remaining);remaining-=applied;return {index, date:i.date, applied}}).filter(x=>x.applied>0)}

/** Validate the complete backup before replacing the user's local data. */
export function isCarteraData(value:unknown):value is Data {
 if(!value||typeof value!=='object')return false
 const d=value as Record<string,unknown>
 if(typeof d.business!=='string'||!Array.isArray(d.customers)||!Array.isArray(d.credits))return false
 const ids=new Set<string>()
 for(const raw of d.customers){if(!raw||typeof raw!=='object')return false;const c=raw as Record<string,unknown>;if(typeof c.id!=='string'||!c.id||ids.has(c.id)||typeof c.name!=='string'||!c.name.trim()||typeof c.phone!=='string'||typeof c.notes!=='string'||typeof c.archived!=='boolean')return false;ids.add(c.id)}
 const creditIds=new Set<string>();const integer=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;const date=(s:unknown)=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const parsed=new Date(s+'T12:00:00');return Number.isFinite(parsed.getTime())&&parsed.toLocaleDateString('en-CA')===s}
 for(const raw of d.credits){if(!raw||typeof raw!=='object')return false;const c=raw as Record<string,unknown>;if(typeof c.id!=='string'||!c.id||creditIds.has(c.id)||typeof c.customerId!=='string'||!ids.has(c.customerId)||typeof c.title!=='string'||!c.title.trim()||!['individual','account','loan'].includes(String(c.type))||!['open','closed','cancelled'].includes(String(c.status))||!date(c.opened)||!(c.due===''||date(c.due))||!integer(c.principal)||typeof c.interest!=='number'||!Number.isFinite(c.interest)||c.interest<0||!Array.isArray(c.fees)||!Array.isArray(c.installments)||!Array.isArray(c.movements)||!c.movements.length)return false;creditIds.add(c.id)
  if(c.plan!==undefined){if(!c.plan||typeof c.plan!=='object')return false;const p=c.plan as Record<string,unknown>;if(!['daily','weekly','biweekly','monthly'].includes(String(p.frequency))||!(p.months===null||(integer(p.months)&&(p.months as number)>=1&&(p.months as number)<=60))||!integer(p.count)||p.count!==c.installments.length||typeof p.round!=='boolean'||!Array.isArray(p.days)||p.days.some((day:unknown)=>!integer(day)||(day as number)>6)||typeof p.start!=='string'||!(p.start===''||date(p.start)))return false}
  if(c.fees.some((x:unknown)=>!x||typeof x!=='object'||typeof (x as Record<string,unknown>).name!=='string'||!integer((x as Record<string,unknown>).amount)))return false
  if(c.installments.some((x:unknown)=>!x||typeof x!=='object'||!date((x as Record<string,unknown>).date)||!integer((x as Record<string,unknown>).amount)||(x as {amount:number}).amount===0))return false
  const moveIds=new Set<string>();let running=0
  for(const item of chronological(c.movements as Movement[])){if(!item||typeof item!=='object')return false;const m=item as Record<string,unknown>;if(typeof m.id!=='string'||!m.id||moveIds.has(m.id)||!['charge','payment'].includes(String(m.kind))||!integer(m.amount)||m.amount===0||!date(m.date)||typeof m.note!=='string'||(m.voidReason!==undefined&&(typeof m.voidReason!=='string'||!m.voidReason.trim())))return false;moveIds.add(m.id);if(!m.voidReason)running+=(m.kind==='charge'?1:-1)*(m.amount as number);if(running<0)return false}
  if(c.status==='closed'&&running!==0)return false
 }
 return true
}
