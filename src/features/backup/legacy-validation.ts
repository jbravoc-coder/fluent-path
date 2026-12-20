export type Customer = { id:string; name:string; phone:string; notes:string; archived:boolean }
export type Movement = { id:string; kind:'charge'|'payment'; amount:number; date:string; note:string; voidReason?:string }
export type Installment = { date:string; amount:number }
export type LoanPlan = { frequency:'daily'|'weekly'|'biweekly'|'monthly'; months:number|null; count:number; round:boolean; days:number[]; start:string }
export type Credit = { id:string; customerId:string; title:string; type:'individual'|'account'|'loan'; status:'open'|'closed'|'cancelled'; opened:string; due:string; principal:number; interest:number; fees:{name:string; amount:number}[]; installments:Installment[]; plan?:LoanPlan; movements:Movement[] }
export type Data = { customers:Customer[]; credits:Credit[]; business:string }
export const chronological=(movements:Movement[])=>movements.map((movement,index)=>({movement,index})).sort((a,b)=>a.movement.date.localeCompare(b.movement.date)||a.index-b.index).map(x=>x.movement)

/** Validate the complete backup before replacing the user's local data. */
export function isLegacyAccountData(value:unknown):value is Data {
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
