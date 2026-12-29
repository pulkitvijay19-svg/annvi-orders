// Production release only. Customer booking and stock posting stay separate.
export const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export const isAdminStaff=role=>role==="admin"||role==="staff";
const whole=v=>v!==null&&v!==undefined&&v!==""&&Number.isSafeInteger(Number(v))&&Number(v)>=0;
const error=msg=>{throw Error(msg)};
export function pendingKey(userId,orderId){return "annvi-production-release-v1:"+userId+":"+orderId}
export function validatePending(p,userId,orderId){
 if(!p||p.userId!==userId||p.orderId!==orderId||!UUID.test(p.requestId)||!Array.isArray(p.payload?.items)||p.payload.items.length<1||p.payload.items.length>200)error("Saved release request is invalid. Contact the administrator; do not create another release.");
 const ids=new Set();
 for(const x of p.payload.items){if(!UUID.test(x.customer_order_item_id)||ids.has(x.customer_order_item_id)||!Number.isSafeInteger(x.quantity)||x.quantity<1||x.quantity>1000000)error("Saved release quantity is invalid. Contact administrator.");ids.add(x.customer_order_item_id);}
 return p;
}
export const totalRequest=p=>p.payload.items.reduce((n,x)=>n+x.quantity,0);
export function lookupPending(storage,key,userId,orderId){const raw=storage.getItem(key);if(!raw)return null;return validatePending(JSON.parse(raw),userId,orderId)}
export function sameRequest(a,b){return !!a&&!!b&&a.requestId===b.requestId&&a.orderId===b.orderId&&a.userId===b.userId&&JSON.stringify(a.payload)===JSON.stringify(b.payload)}
export function clearConfirmed(storage,key,p){const existing=lookupPending(storage,key,p.userId,p.orderId);if(existing&&sameRequest(existing,p))storage.removeItem(key)}
export function storePending(storage,key,p){validatePending(p,p.userId,p.orderId);if(lookupPending(storage,key,p.userId,p.orderId))error("A release request is already pending. Verify it first.");storage.setItem(key,JSON.stringify(p));if(!sameRequest(lookupPending(storage,key,p.userId,p.orderId),p))error("Release request could not be saved safely. Refresh before retrying.")}
export function validState(d,order,role){
 if(!d||d.role!==role||typeof d.release_enabled!=="boolean"||typeof d.tree_casting_enabled!=="boolean"||d.can_release!==(d.release_enabled&&d.tree_casting_enabled&&isAdminStaff(role))||!Array.isArray(d.supported_karats)||d.supported_karats.some(k=>typeof k!=="string")||!Array.isArray(d.releases))error("Release status is unavailable. Refresh.");
 const counts=new Map(order.items.map(x=>[x.id,0])),releases=new Set(),production=new Set(),productionItems=new Set();
 for(const r of d.releases){
  if(!UUID.test(r.release_id)||releases.has(r.release_id)||!UUID.test(r.production_order_id)||production.has(r.production_order_id)||typeof r.production_order_no!=="string"||!r.production_order_no.trim()||!Array.isArray(r.items)||!r.items.length||!whole(r.total_pieces))error("Production release history is incomplete. Refresh.");
  releases.add(r.release_id);production.add(r.production_order_id);
  const seen=new Set();let count=0;
  for(const item of r.items){if(!counts.has(item.customer_order_item_id)||seen.has(item.customer_order_item_id)||!UUID.test(item.production_order_item_id)||productionItems.has(item.production_order_item_id)||!whole(item.quantity)||Number(item.quantity)<1)error("Release line history is inconsistent. Refresh.");seen.add(item.customer_order_item_id);productionItems.add(item.production_order_item_id);count+=Number(item.quantity);counts.set(item.customer_order_item_id,counts.get(item.customer_order_item_id)+Number(item.quantity));}
  if(count!==Number(r.total_pieces))error("Release history total does not match. Refresh.");
 }
 for(const item of order.items){if(!whole(item.released_qty)||counts.get(item.id)!==Number(item.released_qty))error("Order quantities changed or release history is inconsistent. Refresh before releasing.");}
 return d;
}
export function validateReceipt(d,p){
 if(d?.posted!==true||d.request_id!==p.requestId||d.customer_order_id!==p.orderId||!UUID.test(d.release_id)||!UUID.test(d.production_order_id)||typeof d.production_order_no!=="string"||!d.production_order_no.trim()||!whole(d.total_pieces)||Number(d.total_pieces)!==totalRequest(p))error("Release confirmation unavailable. Verify the same request.");
 return d;
}
export function eligible(item,state){return !!state&&state.supported_karats.includes(item.gold_kt)&&Number(item.pending_production_qty)>0}
export function allPending(order,state){return Object.fromEntries(order.items.filter(x=>eligible(x,state)).map(x=>[x.id,String(x.pending_production_qty)]))}
function quantity(v){
 const s=String(v??"").trim();
 if(s==="")return 0;
 if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s))||Number(s)>1000000)error("Enter whole pieces between 0 and 1,000,000.");
 return Number(s);
}
// Backend uses cumulative allocation rounded to 0.001 g. Use integer
// milligrams to mirror it without floating point rounding drift.
function allocatedMg(item,q){
 if(item.approx_weight_g===null||item.approx_weight_g===undefined)return null;
 const s=String(item.approx_weight_g);
 const m=/^(\d+)(?:\.(\d{1,3}))?$/.exec(s);
 if(!m)error("Approximate weight is invalid. Refresh.");
 const mg=BigInt(m[1])*1000n+BigInt((m[2]||"").padEnd(3,"0"));
 const ordered=BigInt(item.quantity),released=BigInt(item.released_qty),qty=BigInt(q);
 const round=n=>(2n*n+ordered)/(2n*ordered);
 return round(mg*(released+qty))-round(mg*released);
}
export function selection(order,state,draft){
 let total=0,weight=0n,unknown=0;const items=[];
 try{
  if(!state)return {items:[],total:0,weight:"0.000",unknown:0,error:""};
  for(const item of order.items){
   const q=quantity(draft[item.id]);
   if(q===0)continue;
   if(!eligible(item,state))error("Line "+item.line_no+" is not available for release.");
   if(q>Number(item.pending_production_qty))error("Line "+item.line_no+" has only "+item.pending_production_qty+" pending pieces.");
   const w=allocatedMg(item,q);
   if(w===null)unknown++;else weight+=w;
   items.push({customer_order_item_id:item.id,quantity:q});total+=q;
  }
  const grams=(weight/1000n).toString()+"."+(weight%1000n).toString().padStart(3,"0");
  return {items,total,weight:grams,unknown,error:""};
 }catch(e){return {items:[],total:0,weight:"0.000",unknown:0,error:e.message}}
}
export function makePending(userId,orderId,requestId,selected){
 if(selected.error||!selected.items.length)error(selected.error||"Enter at least one release quantity.");
 return validatePending({userId,orderId,requestId,payload:{items:selected.items}},userId,orderId);
}
// A first-attempt explicit PostgreSQL rejection rolls back the RPC.
// Ambiguous network failures must retain the original request ID.
export function definiteRejection(e){return ["P0001","42501","22P02","22003","23503","23505","23514","55P03"].includes(e?.code)}
