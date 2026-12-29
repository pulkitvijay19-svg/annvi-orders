// Read-only cart review. The RPC owns all allocation decisions and quantities.
// The reviewed fingerprint, not a browser-calculated allocation, is posted.
const fail=()=>{throw Error("Customer order matching response did not reconcile. Refresh and try again.")};
const qty=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const id=v=>typeof v==="string"&&v.length>0;
const modes=["AUTO","SELECTED","SELECT_REQUIRED","UNLINKED"];
export const planInputKey=(party,cart,choices)=>JSON.stringify([party,cart.map(i=>i.id),cart.filter(i=>choices[i.id]).map(i=>[i.id,choices[i.id]])]);
export const choiceRows=(cart,choices)=>cart.filter(i=>choices[i.id]).map(i=>({inventory_id:i.id,release_item_id:choices[i.id]}));
export function keepChoicesBefore(cart,choices,inventoryId){
 const next={};
 for(const i of cart){if(i.id===inventoryId)break;if(choices[i.id])next[i.id]=choices[i.id]}
 return next;
}
export function checkPlan(plan,party,cart,choices){
 if(plan?.tracking_enabled!==true||plan.party_id!==party||!id(plan.allocation_key)||!Array.isArray(plan.items)||plan.items.length!==cart.length||
    ![plan.linked_pieces,plan.unlinked_pieces,plan.unresolved_pieces].every(qty))fail();
 let linked=0,unlinked=0,unresolved=0;
 for(let k=0;k<cart.length;k++){
  const row=plan.items[k],i=cart[k];
  if(row?.inventory_id!==i.id||row.tag_id!==i.tag_id||row.category!==i.category||row.karat!==i.karat||
     (i.batch_id&&row.batch_id!==i.batch_id)||!modes.includes(row.mode)||!Array.isArray(row.candidates))fail();
  const ids=new Set();
  for(const c of row.candidates){
   if(!id(c.release_item_id)||ids.has(c.release_item_id)||!id(c.customer_order_no)||!id(c.production_order_no)||
      c.category!==row.category||c.karat!==row.karat||!qty(Number(c.available_qty))||Number(c.available_qty)<1)fail();
   ids.add(c.release_item_id);
  }
  const selected=choices[i.id];
  switch(row.mode){
   case "AUTO":
    if(ids.size!==1||!ids.has(row.release_item_id)||(selected&&selected!==row.release_item_id))fail();
    linked++;break;
   case "SELECTED":
    if(ids.size<2||!selected||selected!==row.release_item_id||!ids.has(selected))fail();
    linked++;break;
   case "SELECT_REQUIRED":
    if(ids.size<2||row.release_item_id!==null||selected)fail();
    unresolved++;break;
   case "UNLINKED":
    if(ids.size!==0||row.release_item_id!==null||selected)fail();
    unlinked++;break;
  }
 }
 if(linked!==plan.linked_pieces||unlinked!==plan.unlinked_pieces||unresolved!==plan.unresolved_pieces)fail();
 return plan;
}
export function verifyTrackingReceipt(receipt,payload){
 const request=payload.customer_tracking;
 if(!request)return receipt==null;
 if(receipt?.allocation_key!==request.allocation_key||!qty(receipt.linked_pieces)||!qty(receipt.unlinked_pieces)||!Array.isArray(receipt.items)||receipt.items.length!==payload.item_ids.length)return false;
 let linked=0,unlinked=0;
 const selected=new Map(request.choices.map(x=>[x.inventory_id,x.release_item_id]));
 for(let k=0;k<payload.item_ids.length;k++){
  const row=receipt.items[k],inventoryId=payload.item_ids[k];
  if(row?.inventory_id!==inventoryId)return false;
  if(row.mode==="AUTO"||row.mode==="SELECTED"){
   if(!id(row.release_item_id)||(selected.has(inventoryId)&&selected.get(inventoryId)!==row.release_item_id)||(row.mode==="SELECTED"&&!selected.has(inventoryId)))return false;
   linked++;
  }else if(row.mode==="UNLINKED"&&row.release_item_id===null&&!selected.has(inventoryId))unlinked++;
  else return false;
 }
 return linked===receipt.linked_pieces&&unlinked===receipt.unlinked_pieces;
}
export const candidateLabel=c=>[c.customer_order_no,c.sample_unique_id||c.design_reference||"Line "+c.line_no,c.size?"Size "+c.size:null,c.production_order_no].filter(Boolean).join(" · ");

// Explicit sample preview only; no live RPC, persistence or actual customer IDs.
export function demoPlan(party,cart,choices,previousSales=[]){
 const caps={"demo-a":1,"demo-b":1,"demo-c":2},items=[];
 for(const sale of previousSales)for(const line of sale.customer_tracking?.items||[])if(Object.hasOwn(caps,line.release_item_id))caps[line.release_item_id]--;
 for(const i of cart){
  const eligible=party==="demo-p1"?(i.tag_id.endsWith("1")||i.tag_id.endsWith("2")?["demo-a","demo-b"]:i.tag_id.endsWith("3")?["demo-c"]:[]):[];
  const candidates=eligible.filter(k=>caps[k]>0).map(k=>({release_item_id:k,customer_order_no:k==="demo-b"?"CO-DEMO-002":"CO-DEMO-001",
   line_no:k==="demo-c"?2:1,sample_unique_id:k==="demo-a"?"LR-101":k==="demo-b"?"LR-102":"PD-101",
   size:"",production_order_no:k==="demo-b"?"PO-DEMO-002":"PO-DEMO-001",category:i.category,karat:i.karat,available_qty:caps[k]}));
  const chosen=choices[i.id],auto=candidates.length===1?candidates[0].release_item_id:null;
  if(chosen&&!candidates.some(c=>c.release_item_id===chosen))throw Error("Demo match changed. Clear selections and retry.");
  const rid=auto||chosen||null,mode=candidates.length===0?"UNLINKED":auto?"AUTO":chosen?"SELECTED":"SELECT_REQUIRED";
  if(rid)caps[rid]--;
  items.push({inventory_id:i.id,tag_id:i.tag_id,category:i.category,karat:i.karat,batch_id:i.batch_id||null,mode,release_item_id:rid,candidates});
 }
 return {tracking_enabled:true,party_id:party,allocation_key:"demo:"+planInputKey(party,cart,choices),items,
  linked_pieces:items.filter(i=>i.mode==="AUTO"||i.mode==="SELECTED").length,unlinked_pieces:items.filter(i=>i.mode==="UNLINKED").length,
  unresolved_pieces:items.filter(i=>i.mode==="SELECT_REQUIRED").length};
}
export function demoReceipt(p){return {allocation_key:p.allocation_key,linked_pieces:p.linked_pieces,unlinked_pieces:p.unlinked_pieces,
 items:p.items.map(({inventory_id,release_item_id,mode})=>({inventory_id,release_item_id,mode}))}}
