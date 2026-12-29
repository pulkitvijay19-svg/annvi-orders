"use client";
import {createElement as h,useEffect,useRef,useState} from "react";
import {Button,ErrorBox,QuantityHeaders,QuantityCells} from "./CustomerOrderUI";
import {lineTotals,numberLabel,errorMessage} from "./customerOrderModel";
import {readReleaseState,postRelease,lookupRelease} from "./productionReleaseApi";
import {isAdminStaff,pendingKey,lookupPending,sameRequest,storePending,clearConfirmed,totalRequest,eligible,allPending,selection,makePending,definiteRejection} from "./productionReleaseModel";
import "./productionRelease.css";

function dateTime(v){try{return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(new Date(v))}catch{return "—"}}
function LineLabel({line:l}){
 return h("td",null,h("strong",null,l.category),l.sample_unique_id||l.design_reference?h("div",{className:"co-muted"},l.sample_unique_id||l.design_reference):null,
  l.sample_die_no?h("div",{className:"co-muted"},"Die: "+l.sample_die_no):null,l.size?h("div",{className:"co-muted"},"Size: "+l.size):null,
  l.approx_weight_g!=null?h("div",{className:"co-muted"},"Approx. line wt.: "+Number(l.approx_weight_g).toFixed(3)+" g"):null,l.remarks?h("div",{className:"co-muted"},l.remarks):null);
}

export default function ProductionReleasePanel({order,userId,role,onPosted,onBusy}){
 const admin=isAdminStaff(role),key=pendingKey(userId,order.id);
 const [state,setState]=useState({data:null,loading:true,error:""}),[revision,setRevision]=useState(0);
 const [draft,setDraft]=useState({}),[pending,setPending]=useState(null),[storageError,setStorageError]=useState("");
 const [storageReady,setStorageReady]=useState(!admin),[message,setMessage]=useState(""),[problem,setProblem]=useState("");
 const [busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false);
 const lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[]);
 useEffect(()=>{
  let active=true;setState({data:null,loading:true,error:""});
  readReleaseState(userId,order,role).then(data=>{if(active)setState({data,loading:false,error:""})},e=>{if(active)setState({data:null,loading:false,error:errorMessage(e)})});
  return()=>{active=false};
 },[userId,order,role,revision]);
 useEffect(()=>{
  if(!admin)return;
  function recover(){
   try{const p=lookupPending(localStorage,key,userId,order.id);setPending(p);setStorageError("");setStorageReady(true);if(p){setConfirm(false);setDraft(Object.fromEntries(p.payload.items.map(x=>[x.customer_order_item_id,String(x.quantity)])));}}
   catch(e){setStorageError("Release request storage unavailable. "+errorMessage(e));setStorageReady(false);}
  }
  recover();
  function sync(e){if(e.key===key&&!lock.current)recover()}
  window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync);
 },[admin,key,userId,order.id]);
 const d=state.data,sel=selection(order,d,draft),hasEligible=!!d&&order.items.some(l=>eligible(l,d));
 const editable=admin&&storageReady&&!pending&&!busy&&!!d&&!confirm;
 const canPost=editable&&d.can_release&&hasEligible&&!sel.error&&sel.total>0;
 function change(id,v){if(!editable)return;setDraft(old=>({...old,[id]:v}));setProblem("");setMessage("");}
 function setAll(){if(!editable)return;setDraft(allPending(order,d));setProblem("");setMessage("");}
 function clear(){if(!editable)return;setDraft({});setProblem("");setMessage("");}
 function begin(){if(lock.current)return false;lock.current=true;setBusy(true);onBusy?.(true);setProblem("");setMessage("");return true}
 function end(){lock.current=false;if(mounted.current)setBusy(false);onBusy?.(false)}
 function succeed(p,receipt){
  // Only clear the very same request, never another tab's request.
  try{clearConfirmed(localStorage,key,p)}catch{/* receipt is authoritative; retained request can be checked safely */}
  if(mounted.current){setPending(null);setDraft({});setConfirm(false);}
  onPosted(receipt);
 }
 async function submit(){
  if(!confirm||!d?.can_release||sel.error||!sel.total||pending||!storageReady||!begin())return;
  let p=null,started=false;
  setConfirm(false);
  try{
   if(!globalThis.crypto?.randomUUID)throw Error("Secure request ID unavailable. Use localhost or HTTPS.");
   p=makePending(userId,order.id,crypto.randomUUID(),sel);
   storePending(localStorage,key,p);setPending(p);
   started=true;const receipt=await postRelease(userId,p);succeed(p,receipt);
  }catch(e){
   if(started&&p&&definiteRejection(e)){
    try{clearConfirmed(localStorage,key,p);if(mounted.current)setPending(null);}catch{/* retain pending state */}
    if(mounted.current)setProblem(errorMessage(e)+" Refresh order quantities before trying again.");
   }else if(started){if(mounted.current)setProblem("Release not confirmed. Do not create a new request. "+errorMessage(e));}
   else if(mounted.current){setProblem(errorMessage(e));try{setPending(lookupPending(localStorage,key,userId,order.id))}catch{setStorageReady(false)}}
  }finally{end();}
 }
 async function verifyOrRetry(retry){
  if(!pending||!admin||!storageReady||!begin())return;
  const p=pending;
  try{
   if(!sameRequest(lookupPending(localStorage,key,userId,order.id),p))throw Error("Saved request changed in another tab. Refresh first.");
   let receipt=await lookupRelease(userId,p);
   if(!receipt.posted&&retry){
    if(!d?.can_release)throw Error("Release is not activated. The original request is retained.");
    receipt=await postRelease(userId,p);
   }
   if(receipt.posted)succeed(p,receipt);
   else if(mounted.current)setMessage("No committed release found yet. Retry the same request when enabled; do not create another.");
  }catch(e){if(mounted.current)setProblem("Request remains unconfirmed. "+errorMessage(e));}
  finally{end();}
 }
 const viewDraft=pending?Object.fromEntries(pending.payload.items.map(x=>[x.customer_order_item_id,String(x.quantity)])):draft;
 function row(l){
  const can=eligible(l,d),value=viewDraft[l.id]??"";
  return h("tr",{key:l.id,className:admin&&Number(value)>0?"pr-selected":""},h(LineLabel,{line:l}),h("td",null,l.gold_kt),h(QuantityCells,{p:lineTotals(l)}),
   admin?h("td",{className:"pr-inputcell"},can||pending&&value?h("input",{type:"number",className:"pr-qty",inputMode:"numeric",min:0,max:l.pending_production_qty,step:1,
    placeholder:"0",value,disabled:!editable||!can,"aria-label":"Release pieces for "+l.category+" line "+l.line_no,onChange:e=>change(l.id,e.target.value)}):
    h("span",{className:"co-muted"},Number(l.pending_production_qty)===0?"—":d?"KT unavailable":"—")):null);
 }
 return h("div",null,
  h("section",{className:"co-panel pr-panel"},
   h("div",{className:"co-sectionhead pr-sectionhead"},h("div",null,h("h2",null,"Order items"),admin?h("p",{className:"co-muted"},"Enter release pieces in any booked line. Leave blank to skip."):null),
    admin?h("div",{className:"co-actions"},h(Button,{small:true,disabled:!editable||!hasEligible,onClick:setAll},"Select all pending"),h(Button,{small:true,disabled:!editable,onClick:clear},"Clear")):null),
   state.loading?h("p",{className:"co-muted",role:"status"},"Checking production release…"):null,
   h(ErrorBox,{message:state.error},h(Button,{small:true,disabled:busy,onClick:()=>setRevision(x=>x+1)},"Retry status")),
   h(ErrorBox,{message:storageError}),
   admin&&d&&!d.can_release?h("div",{className:"co-banner pr-inline"},"Production release is not activated. Quantities can be reviewed; posting is disabled."):null,
   pending&&admin?h("div",{className:"co-banner pr-recovery"},h("div",null,h("strong",null,"Release confirmation pending"),h("p",null,numberLabel(totalRequest(pending))+" pcs · "+pending.payload.items.length+" line(s). Use the same request.")),
    h("div",{className:"co-actions"},h(Button,{small:true,disabled:busy||!storageReady,onClick:()=>verifyOrRetry(false)},"Check saved release"),h(Button,{small:true,primary:true,disabled:busy||!storageReady||!d?.can_release,onClick:()=>verifyOrRetry(true)},"Retry same request"))):null,
   h(ErrorBox,{message:problem}),message?h("div",{className:"co-notice",role:"status"},message):null,
   h("div",{className:"co-table-wrap"},h("table",{className:"co-table co-detailtable pr-table "+(admin?"pr-editable":"" )},h("thead",null,h("tr",null,h("th",{scope:"col"},"Category / Design"),h("th",{scope:"col"},"Karat"),h(QuantityHeaders),admin?h("th",{scope:"col",className:"pr-inputcell"},"Release qty"):null)),h("tbody",null,order.items.map(row)))),
   admin?h("div",{className:"pr-summary"},
    h("div",{className:"pr-metrics"},h("div",null,h("span",null,"Selected lines"),h("strong",null,numberLabel(pending?pending.payload.items.length:sel.items.length))),
     h("div",null,h("span",null,"Release pieces"),h("strong",null,numberLabel(pending?totalRequest(pending):sel.total))),
     h("div",null,h("span",null,"Approx. release wt."),h("strong",null,pending?"—":sel.unknown===sel.items.length&&sel.unknown>0?"Unknown":sel.weight+" g"+(sel.unknown?" + unknown":"")))),
    sel.error&&!pending?h("p",{className:"co-late",role:"alert"},sel.error):null,
    confirm?h("div",{className:"pr-confirm"},h("div",null,h("strong",null,"Confirm "+numberLabel(sel.total)+" pieces into production?"),h("p",{className:"co-muted"},"Creates one production order, available in Tree Planning. No gold or stock entry is made.")),
     h("div",{className:"co-actions"},h(Button,{primary:true,disabled:busy||!d?.can_release||!!sel.error||!sel.total,onClick:submit},"Confirm release"),h(Button,{disabled:busy,onClick:()=>setConfirm(false)},"Cancel"))):
     h("div",{className:"co-actions"},h(Button,{primary:true,disabled:!canPost,onClick:()=>{setProblem("");setMessage("");setConfirm(true)}},busy?"Checking…":"Release to Production"),!hasEligible&&d?h("span",{className:"co-muted"},"No eligible pending pieces."):null)):null),
  h("section",{className:"co-panel pr-history"},h("div",{className:"co-sectionhead"},h("h2",null,"Production release history"),h("span",{className:"co-muted"},d?d.releases.length+" production order(s)":"")),
   state.loading?h("p",{className:"co-muted"},"Loading release history…"):null,
   d&&d.releases.length===0?h("p",{className:"co-muted"},"No production releases yet."):null,
   d&&d.releases.length>0?h("div",{className:"co-table-wrap"},h("table",{className:"co-table pr-historytable"},h("thead",null,h("tr",null,h("th",null,"Production order"),h("th",null,"Released on / by"),h("th",null,"Pieces"),h("th",null,"Production status"),h("th",null,"Items"))),
    h("tbody",null,d.releases.map(r=>h("tr",{key:r.release_id},h("td",null,h("strong",{className:"co-orderno"},r.production_order_no)),h("td",null,dateTime(r.created_at),h("div",{className:"co-muted"},r.released_by||"—")),h("td",{className:"co-num"},numberLabel(r.total_pieces)),h("td",null,h("span",{className:"co-tag"},r.production_status||"—")),h("td",null,h("details",null,h("summary",null,r.items.length+" line(s)"),...r.items.map(i=>h("div",{key:i.production_order_item_id,className:"pr-historyitem"},i.category+" · "+i.gold_kt+" · "+numberLabel(i.quantity)+" pcs"))))))))):null,
   h("p",{className:"co-muted pr-history-note"},order.trackingEnabled?"Released quantities update immediately. Ready is verified stock; Delivered reflects confirmed customer-linked sales.":"Released quantities update immediately. Live Ready / Delivered tracking is not activated.")));
}
