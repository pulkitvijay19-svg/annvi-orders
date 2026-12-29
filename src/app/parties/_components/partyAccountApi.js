import {supabase} from "../../../lib/supabaseClient";
import {uuid,progressCounts,quoteChecked,confirmed} from "./partyAccountModel";
export async function actor(owner){
 const r=await supabase.auth.getUser();
 if(r.error)throw r.error;
 if(r.data?.user?.id!==owner)throw Error("Login changed. Reload and sign in again.");
}
async function rpc(name,args){const {data,error}=await supabase.rpc(name,args);if(error)throw error;return data}
async function readAll(query){
 const result=[],seen=new Set();let count=null;
 for(let page=0;page<250;page++){
  const r=await query().range(result.length,result.length+199);
  if(r.error)throw r.error;
  if(!Array.isArray(r.data)||r.data.length>200)throw Error("Invalid database response.");
  if(Number.isInteger(r.count)){if(count!==null&&count!==r.count)throw Error("List changed during refresh. Retry.");count=r.count}
  for(const x of r.data){if(!uuid(x.id)||seen.has(x.id))throw Error("List changed during refresh. Retry.");seen.add(x.id);result.push(x)}
  if(count!==null){if(result.length===count)return result;if(result.length>count||!r.data.length)throw Error("Incomplete database response.")}
  else if(r.data.length<200)return result;
 }
 throw Error("Read limit reached. Contact administrator.");
}
export async function readWorkspace(owner){
 await actor(owner);
 const [pm,co,parties]=await Promise.all([
 rpc("pm_get_status_v1"),rpc("co_get_status_v1"),
 readAll(()=>supabase.from("parties").select("id,party_name,mobile,city,address,gst_no",{count:"exact"}).eq("is_active",true).order("party_name").order("id"))
 ]);
 if(typeof pm?.posting_enabled!=="boolean"||!Number.isSafeInteger(Number(pm.party_count))||Number(pm.party_count)!==parties.length)throw Error("Party directory changed during loading. Refresh.");
 if(typeof co?.can_book!=="boolean"||!["admin","staff","user"].includes(co.role))throw Error("Party booking permissions unavailable.");
 return {postingEnabled:pm.posting_enabled,canAdd:co.can_book,role:co.role,parties};
}
export async function addParty(owner,p){
 await actor(owner);
 const d=await rpc("co_add_party_v1",{p_party_name:p.name.trim(),p_mobile:p.mobile.trim()||null,p_city:p.city.trim()||null,p_address:p.address.trim()||null,p_gst_no:p.gst.trim()||null});
 if(!uuid(d?.id)||!d.party_name||typeof d.reused!=="boolean")throw Error("Party confirmation unavailable. Refresh directory before retrying.");
 return d;
}
export async function readAccount(owner,partyId){
 await actor(owner);
 const a=await rpc("pm_get_account_v1",{p_party_id:partyId});
 if(a?.party_id!==partyId||typeof a.posting_enabled!=="boolean"||!Array.isArray(a.sales)||["gold_review_required","cash_review_required","sale_review_required"].some(k=>typeof a[k]!=="boolean"))throw Error("Invalid party account response.");
 for(const [key,flag] of [["gold_advance_995","gold_review_required"],["cash_deposit","cash_review_required"],["pending_gold_995","sale_review_required"],["pending_cash","sale_review_required"]]){
  if(a[flag]===false&&(a[key]===null||a[key]===undefined||a[key]===""||!Number.isFinite(Number(a[key]))||Number(a[key])<0))throw Error("Party balances incomplete. Refresh.");
 }
 const seen=new Set();
 for(const s of a.sales){if(!uuid(s.sale_id)||seen.has(s.sale_id)||typeof s.review_required!=="boolean")throw Error("Invalid sale due response.");seen.add(s.sale_id);if(!s.review_required&&["pending_gold_995","pending_cash"].some(k=>s[k]===null||s[k]===undefined||!Number.isFinite(Number(s[k]))||Number(s[k])<0))throw Error("Invalid sale due.");}
 return a;
}
export async function readCustomerOrders(owner,partyId){
 await actor(owner);
 const [headers,progress]=await Promise.all([
  readAll(()=>supabase.from("annvi_customer_orders").select("id,order_no,order_type,delivery_date,priority,created_at,party_id",{count:"exact"}).eq("party_id",partyId).order("created_at",{ascending:false}).order("id")),
  rpc("cd_get_progress_v1",{p_customer_order_id:null})
 ]);
 if(progress?.tracking_enabled!==true||!Array.isArray(progress.orders)||!Array.isArray(progress.lines)||progress.lines.length!==0)throw Error("Verified customer progress unavailable.");
 const m=new Map();
 for(const r of progress.orders){if(!uuid(r.customer_order_id)||m.has(r.customer_order_id))throw Error("Customer progress response changed.");m.set(r.customer_order_id,r)}
 return headers.map(h=>{if(h.party_id!==partyId||!m.has(h.id))throw Error("Customer order progress changed. Refresh.");return {...h,...progressCounts(m.get(h.id))}});
}
export async function readProduction(owner,partyId,customerOrders){
 await actor(owner);
 const direct=await readAll(()=>supabase.from("orders").select("id,order_no,party_id,created_at,delivery_date,status",{count:"exact"}).eq("party_id",partyId).order("created_at",{ascending:false}).order("id"));
 const map=new Map(direct.map(row=>{
  if(row.party_id!==partyId)throw Error("Production party details incomplete.");
  return [row.id,{...row,pieces:0,canOpen:true}];
 }));
 // Paginate order items separately to avoid PostgREST nested-row truncation.
 for(let i=0;i<direct.length;i+=80){
  const ids=direct.slice(i,i+80).map(r=>r.id);
  const items=await readAll(()=>supabase.from("order_items").select("id,order_id,quantity",{count:"exact"}).in("order_id",ids).order("id"));
  for(const item of items){
   const o=map.get(item.order_id),n=item.quantity===null||item.quantity===undefined?NaN:Number(item.quantity);
   if(!o||!Number.isSafeInteger(n)||n<0)throw Error("Production quantity needs review.");
   o.pieces+=n;if(!Number.isSafeInteger(o.pieces))throw Error("Production quantity out of range.");
  }
 }
 // Linked releases are read only through the authorized PR RPC. Do not infer
 // associations by party name, date, or design. Limit concurrency.
 for(let i=0;i<customerOrders.length;i+=6){
  const chunk=customerOrders.slice(i,i+6);
  const responses=await Promise.all(chunk.map(o=>rpc("pr_get_order_state_v1",{p_customer_order_id:o.id})));
  for(let j=0;j<chunk.length;j++){
   if(!Array.isArray(responses[j]?.releases))throw Error("Production release history unavailable.");
   for(const r of responses[j].releases){
    if(!uuid(r.production_order_id)||!Number.isSafeInteger(Number(r.total_pieces))||Number(r.total_pieces)<=0)throw Error("Invalid production release history.");
    const prev=map.get(r.production_order_id);
    if(prev?.canOpen&&prev.pieces!==Number(r.total_pieces))throw Error("Released production quantities changed. Refresh.");
    if(prev?.customerOrderId&&prev.customerOrderId!==chunk[j].id)throw Error("Production order has conflicting customer links.");
    map.set(r.production_order_id,{id:r.production_order_id,order_no:r.production_order_no,created_at:r.created_at,status:r.production_status,pieces:Number(r.total_pieces),canOpen:!!prev?.canOpen,customerOrderId:chunk[j].id,customerOrderNo:chunk[j].order_no});
   }
  }
 }
 return Array.from(map.values()).sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||""))||a.id.localeCompare(b.id));
}
export async function readSales(owner,partyId){
 await actor(owner);
 return readAll(()=>supabase.from("sales").select("id,sale_no,party_id,payment_mode,total_pieces,dispatched_at,total_995_gold,total_cash_amount,gold_received,cash_received,advance_gold_adjusted",{count:"exact"}).eq("party_id",partyId).order("dispatched_at",{ascending:false}).order("id"));
}
export async function readLedger(owner,partyId){
 await actor(owner);
 const rows=[],seen=new Set();
 for(let i=0;i<250;i++){
  const d=await rpc("pm_get_ledger_v1",{p_party_id:partyId,p_limit:200,p_offset:rows.length});
  if(!Array.isArray(d)||d.length>200)throw Error("Invalid ledger response.");
  for(const r of d){const k=r.account+":"+r.id;if(!uuid(r.id)||!["GOLD","CASH"].includes(r.account)||seen.has(k))throw Error("Ledger changed during refresh. Retry.");seen.add(k);rows.push(r)}
  if(d.length<200)return rows;
 }
 throw Error("Ledger read limit reached. Contact administrator.");
}
export async function quote(owner,partyId,p){
 await actor(owner);
 return quoteChecked(await rpc("pm_quote_entry_v1",{p_party_id:partyId,p_payload:p}),partyId,p);
}
export async function post(owner,p){
 await actor(owner);
 const r=await rpc("pm_post_entry_v1",{p_request_id:p.requestId,p_party_id:p.partyId,p_payload:p.payload});
 if(!confirmed(r,p))throw Error("Save confirmation missing. Retry the same request; do not enter a new receipt.");
 return r;
}
