"use client";
import {createElement as h,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useRequireAuth} from "../../lib/useRequireAuth";
import {MODES,LABEL,TABS,isGold,settlement,today,dateLabel,number,grams,money,emptyForm,payload,dueSales,blockedMode,orderMetrics,ledgerDescription,ledgerEffect,pendingKey,readPending,knownUnposted,errorMessage} from "./_components/partyAccountModel";
import {readWorkspace,readAccount,readCustomerOrders,readProduction,readSales,readLedger,addParty,quote,post} from "./_components/partyAccountApi";
import "./partyAccounts.css";

const blankParty=()=>({name:"",mobile:"",city:"",gst:"",address:""});
const init=()=>({loading:true,data:null,error:""});
const SALE_LABEL={GOLD:"Gold",CASH:"Cash",MIXED:"Gold + Cash"};
const searchMatch=(q,values)=>!q.trim()||values.some(v=>String(v??"").toLowerCase().includes(q.trim().toLowerCase()));
const label=(x)=>x??"—";
const lockedMode=(data,m)=>blockedMode(data,m)||settlement(m)&&dueSales(data,m).length===0;
function Button({primary=false,small=false,children,className="",...p}){return h("button",{type:"button",...p,className:"pm-btn "+(primary?"pm-primary ":"")+(small?"pm-small ":"")+className},children)}
function Field({id,title,children,wide=false}){return h("div",{className:"pm-field"+(wide?" pm-wide":"")},h("label",{htmlFor:id},title),children)}
function Input({onValue,...props}){return h("input",{...props,onChange:e=>onValue(e.target.value)})}
function Textarea({onValue,...props}){return h("textarea",{...props,onChange:e=>onValue(e.target.value)})}
function ErrorBox({message,children}){return message?h("div",{className:"pm-error",role:"alert"},h("span",null,message),children):null}
function Notice({children}){return children?h("div",{className:"pm-notice",role:"status"},children):null}
function Status({children,tone=""}){return h("span",{className:"pm-tag "+tone},children)}
function DataLink({href,children="View ›"}){return h(Link,{href,prefetch:false,className:"pm-link"},children)}
function useLoad(load,deps,enabled=true){
 const [state,setState]=useState(init);
 useEffect(()=>{
  let live=true;setState(init());
  if(!enabled)return()=>{live=false};
  Promise.resolve().then(load).then(data=>{if(live)setState({loading:false,data,error:""})},e=>{if(live)setState({loading:false,data:null,error:errorMessage(e)})});
  return()=>{live=false};
 },[...deps,enabled]); // loader is bound to these explicit data dependencies
 return state;
}
function Dialog({title,onClose,busy=false,children}){
 const ref=useRef(null);
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[]);
 return h("dialog",{ref,className:"pm-dialog",onCancel:e=>{e.preventDefault();if(!busy)onClose()},"aria-label":title},
  h("div",{className:"pm-dialog-head"},h("h2",null,title),h(Button,{small:true,onClick:onClose,disabled:busy,"aria-label":"Close dialog"},"×")),
  children);
}
function AddParty({owner,onClose,onDone}){
 const [form,setForm]=useState(blankParty),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const guard=useRef(false);
 async function submit(e){e.preventDefault();if(guard.current)return;guard.current=true;setBusy(true);setError("");
  try{if(!form.name.trim())throw Error("Party name is required.");const d=await addParty(owner,form);onDone(d)}
  catch(e){setError(errorMessage(e))}finally{guard.current=false;setBusy(false)}
 }
 function field(k,title,max,type="text",required=false){return h(Field,{id:"pm-add-"+k,title,wide:k==="name"},h(Input,{id:"pm-add-"+k,type,value:form[k],maxLength:max,required,disabled:busy,onValue:v=>setForm(f=>({...f,[k]:v}))}))}
 return h(Dialog,{title:"Add party",onClose,busy},h("form",{onSubmit:submit},
  h("div",{className:"pm-dialog-body pm-form-grid"},field("name","Party name *",150,"text",true),field("mobile","Mobile number",40,"tel"),field("city","City",100),field("gst","GST number",30),
    h(Field,{id:"pm-add-address",title:"Address",wide:true},h(Textarea,{id:"pm-add-address",value:form.address,maxLength:500,rows:2,disabled:busy,onValue:v=>setForm(f=>({...f,address:v}))})),
    h("div",{className:"pm-wide"},h(ErrorBox,{message:error}))),
  h("div",{className:"pm-dialog-foot"},h(Button,{onClick:onClose,disabled:busy},"Cancel"),h(Button,{primary:true,type:"submit",disabled:busy||!form.name.trim()},busy?"Saving…":"Save & select party"))));
}
function PartyDetails({party,onClose}){
 return h(Dialog,{title:"Party details",onClose},h("div",{className:"pm-dialog-body pm-info"},...[
 ["Name",party.party_name],["Mobile",party.mobile],["City",party.city],["GST number",party.gst_no],["Address",party.address]
 ].map(([a,b])=>h("div",{key:a},h("small",null,a),h("strong",null,b||"—")))),h("div",{className:"pm-dialog-foot"},h(Button,{onClick:onClose},"Close")));
}
function Metric({name,value,note,review=false,due=false}){
 return h("div",{className:"pm-metric "+(due?"pm-due":"")},h("span",null,name),h("strong",{className:review?"pm-review":""},review?"Review required":value),h("small",null,note));
}
function BalanceCards({account}){
 return h("div",{className:"pm-metrics"},
  h(Metric,{name:"Gold advance (995)",value:grams(account?.gold_advance_995),note:"Available advance",review:account?.gold_review_required===true}),
  h(Metric,{name:"Cash deposit balance",value:money(account?.cash_deposit),note:"Unconverted deposit",review:account?.cash_review_required===true}),
  h(Metric,{name:"Pending gold (995)",value:grams(account?.pending_gold_995),note:"Sale dues",due:true,review:account?.sale_review_required===true}),
  h(Metric,{name:"Pending cash",value:money(account?.pending_cash),note:"Sale dues",due:true,review:account?.sale_review_required===true}));
}
function EntryDialog({owner,party,account,mode,sale,postingEnabled,onClose,onPost,busy:posting}){
 const [f,setF]=useState(()=>emptyForm(mode,sale)),[review,setReview]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const guard=useRef(false);
 const sales=dueSales(account,f.mode),blocked=blockedMode(account,f.mode);
 const active=busy||posting;
 function update(k,v){setReview(null);setError("");setF(p=>({...p,[k]:v}))}
 async function prepare(e){e.preventDefault();if(guard.current||active||blocked)return;guard.current=true;setBusy(true);setReview(null);setError("");
  try{const p=payload(f),q=await quote(owner,party.id,p);setReview({p,q})}catch(e){setError(errorMessage(e))}finally{guard.current=false;setBusy(false)}
 }
 function input(k,title,props={}){return h(Field,{id:"pm-ent-"+k,title,wide:k==="reference_no"},h(Input,{id:"pm-ent-"+k,value:f[k],disabled:active,onValue:v=>update(k,v),...props}))}
 const q=review?.q;
 const saleLabel=s=>s.sale_no+" · "+(f.mode==="GOLD_SETTLEMENT"?grams(s.pending_gold_995):money(s.pending_cash))+" pending";
 return h(Dialog,{title:"New account entry",onClose,busy:active},
 h("form",{onSubmit:prepare},
 h("div",{className:"pm-dialog-body"},
   h("div",{className:"pm-entry-party"},h("strong",null,party.party_name),h("span",null,postingEnabled?"Live posting":"Preview · Posting disabled")),
   h(Field,{id:"pm-mode",title:"Transaction type"},h("select",{id:"pm-mode",value:f.mode,disabled:active,onChange:e=>{setF(p=>({...emptyForm(e.target.value),transaction_date:p.transaction_date,reference_no:p.reference_no,remarks:p.remarks}));setReview(null);setError("")}},MODES.map(([k,v])=>h("option",{key:k,value:k},v)))),
   blocked?h("div",{className:"pm-warning"},"This account or sale balance requires review before entry."):null,
   settlement(f.mode)?h(Field,{id:"pm-sale",title:"Sale against which payment was received"},h("select",{id:"pm-sale",required:true,value:f.sale_id,disabled:active,onChange:e=>update("sale_id",e.target.value)},h("option",{value:""},"Select pending sale"),sales.map(s=>h("option",{key:s.sale_id,value:s.sale_id},saleLabel(s))))):null,
   settlement(f.mode)&&!sales.length?h("p",{className:"pm-muted"},"No verified pending sale for this payment type."):null,
   h("div",{className:"pm-form-grid"},
    isGold(f.mode)?h(Field,{id:"pm-ent-received_999",title:"999 Gold received (g)"},h(Input,{id:"pm-ent-received_999",value:f.received_999,disabled:active,inputMode:"decimal",placeholder:"0.000",onValue:v=>update("received_999",v)})):null,
    isGold(f.mode)?input("received_995","995 Gold received (g)",{inputMode:"decimal",placeholder:"0.000"}):input("cash_amount",f.mode==="CASH_TO_GOLD"?"Deposit amount to convert (₹)":"Cash received (₹)",{inputMode:"decimal",placeholder:"0.00",required:true}),
    f.mode==="CASH_TO_GOLD"?input("gold_rate_995","Manual 995 gold rate (₹/g)",{inputMode:"decimal",placeholder:"0.00",required:true}):null,
    input("transaction_date","Transaction date",{type:"date",required:true,max:today()}),
    input("reference_no","Reference (optional)",{maxLength:200,placeholder:"Receipt / transfer reference"}),
    h(Field,{id:"pm-entry-remarks",title:"Remarks (optional)",wide:true},h(Textarea,{id:"pm-entry-remarks",value:f.remarks,disabled:active,maxLength:2000,rows:2,onValue:v=>update("remarks",v)}))),
   h("p",{className:"pm-muted pm-entry-note"},f.mode==="CASH_TO_GOLD"?"Existing cash deposit is debited and equivalent 995 gold advance is credited. No money received again.":settlement(f.mode)?"Payment reduces only the selected sale due; it does not create an advance or deposit.":"This receipt increases the available advance or deposit; it does not reduce an existing sale due."),
   h(ErrorBox,{message:error}),
   q?h("section",{className:"pm-quote","aria-label":"Server calculated preview"},
      h("div",{className:"pm-sectionhead"},h("h3",null,"Review entry"),h(Status,{tone:"good"},"Server calculated")),
      h("div",{className:"pm-quote-amount"},
       (isGold(q.mode)||q.mode==="CASH_TO_GOLD")?h("div",null,h("span",null,"995 equivalent"),h("strong",null,grams(q.gold_995))):null,
       !isGold(q.mode)?h("div",null,h("span",null,q.mode==="CASH_TO_GOLD"?"Cash deposit used":"Cash received"),h("strong",null,money(q.cash_amount))):null),
      q.sale_before?h("p",{className:"pm-muted"},"Sale: "+q.sale_before.sale_no+" · Before: "+(q.mode==="GOLD_SETTLEMENT"?grams(q.sale_before.pending_gold_995):money(q.sale_before.pending_cash))):null,
      h("div",{className:"pm-quote-grid"},...[["Gold advance (995)",grams(q.before.gold_advance_995),grams(q.gold_advance_after_995)],["Cash deposit",money(q.before.cash_deposit),money(q.cash_deposit_after)],["Pending gold (995)",grams(q.before.pending_gold_995),grams(q.pending_gold_after_995)],["Pending cash",money(q.before.pending_cash),money(q.pending_cash_after)]].map(([a,b,c])=>h("div",{key:a},h("span",null,a),h("small",null,b+" →"),h("strong",null,c)))),
      !postingEnabled?h("p",{className:"pm-muted"},"Preview only. Nothing will be saved until activation."):null):null),
  h("div",{className:"pm-dialog-foot"},h(Button,{disabled:active,onClick:onClose},"Close"),h(Button,{type:"submit",disabled:active||blocked||settlement(f.mode)&&!sales.length},busy?"Calculating…":q?"Refresh preview":"Preview entry"),
   h(Button,{primary:true,disabled:active||!postingEnabled||!q||blocked,onClick:()=>onPost(party.id,{...review.p,quote_key:q.quote_key})},posting?"Saving…":"Confirm & save"))));
}
function Table({headers,rows,render,empty="No matching records."}){
 return h("div",{className:"pm-tablewrap"},h("table",{className:"pm-table"},h("thead",null,h("tr",null,headers.map((head,i)=>h("th",{scope:"col",key:i,className:head[1]?"pm-num":""},head[0])))),
  h("tbody",null,rows.length?rows.map(r=>h("tr",{key:r.id||r.sale_id},render(r).map((cell,i)=>h("td",{key:i,className:headers[i][1]?"pm-num":""},cell)))):h("tr",null,h("td",{colSpan:headers.length,className:"pm-empty"},empty)))));
}
const H=(...labels)=>labels.map(x=>Array.isArray(x)?x:[x,false]);
function Activity({owner,party,role,revision,accountState,customerState,entry,onRefresh,writesBusy}){
 const [tab,setTab]=useState("orders"),[q,setQ]=useState(""),[filter,setFilter]=useState("All");
 const customerRows=customerState.data||[];
 const production=useLoad(()=>readProduction(owner,party.id,customerRows),[owner,party.id,revision,customerState.data],tab==="production"&&!!customerState.data);
 const sales=useLoad(()=>readSales(owner,party.id),[owner,party.id,revision],tab==="sales");
 const ledger=useLoad(()=>readLedger(owner,party.id),[owner,party.id,revision],tab==="gold"||tab==="cash");
 const account=accountState.data;
 const [viewSale,setViewSale]=useState(null);
 const active=tab==="orders"?customerState:tab==="production"?production:tab==="sales"?accountState:ledger;
 const saleMap=new Map((sales.data||[]).map(s=>[s.id,s]));
 const saleNos=new Map((account?.sales||[]).map(s=>[s.sale_id,s.sale_no]));
 const base=tab==="orders"?customerRows:tab==="production"?production.data||[]:tab==="sales"?account?.sales||[]:(ledger.data||[]).filter(l=>l.account===(tab==="gold"?"GOLD":"CASH"));
 const completed=s=>["completed","delivered","dispatched","ready","cancelled","canceled"].includes(String(s||"").toLowerCase());
 let options=tab==="orders"?["All","Live","Delivered"]:tab==="production"?["All","Open","Finished / closed"]:tab==="sales"?["All","Pending","Settled","Review"]:["All",...new Set(base.map(r=>ledgerEffect(r)))];
 const rows=base.filter(r=>{
   let match=filter==="All"||!options.includes(filter);
   if(tab==="orders")match||=filter==="Live"?r.status!=="Delivered":r.status==="Delivered";
   else if(tab==="production")match||=filter==="Open"?!completed(r.status):completed(r.status);
   else if(tab==="sales")match||=filter==="Review"?r.review_required:!r.review_required&&(filter==="Pending"?(Number(r.pending_gold_995)>0||Number(r.pending_cash)>0):(Number(r.pending_gold_995)===0&&Number(r.pending_cash)===0));
   else match||=filter===ledgerEffect(r);
   return match&&searchMatch(q,[r.order_no,r.customerOrderNo,r.sale_no,r.sale_id,saleNos.get(r.sale_id),r.reference_no,r.remarks,r.entry_type,r.status,tab==="sales"?SALE_LABEL[saleMap.get(r.sale_id)?.payment_mode]:""]);
 });
 const headers=tab==="orders"?H("Order / type","Delivery",["Ordered",true],["Pending",true],["In production",true],["Ready",true],["Delivered",true],"Status",""):
 tab==="production"?H("Production order","Customer order","Release / created",["Pieces",true],"Status",""):
 tab==="sales"?H("Sale / date","Mode",["Pieces",true],["Gold due (995)",true],["Cash due",true],""):
 H("Date","Transaction","Reference",["Amount",true],"Account effect","Remarks");
 const render=r=>{
  if(tab==="orders")return [h("div",null,h("strong",null,r.order_no),h("small",null,r.order_type)),dateLabel(r.delivery_date),number(r.ordered),number(r.pending_production),number(r.in_production),number(r.ready),number(r.delivered),h(Status,{tone:r.status==="Delivered"?"good":"wait"},r.status),h(DataLink,{href:"/customer-orders/"+r.id})];
  if(tab==="production")return [h("strong",null,r.order_no||"—"),r.customerOrderId?h(DataLink,{href:"/customer-orders/"+r.customerOrderId},r.customerOrderNo):"—",dateLabel(r.created_at),number(r.pieces),h(Status,{tone:completed(r.status)?"good":""},r.status||"—"),r.canOpen?h(DataLink,{href:"/orders/"+r.id}):r.customerOrderId?h(DataLink,{href:"/customer-orders/"+r.customerOrderId},"Order ›"):"—"];
  if(tab==="sales"){const info=saleMap.get(r.sale_id);return [h("div",null,h("strong",{className:"pm-ref"},r.sale_no||"—"),h("small",null,dateLabel(r.sale_date))),SALE_LABEL[info?.payment_mode]||info?.payment_mode||"—",number(info?.total_pieces),r.review_required?h(Status,{tone:"wait"},"Review"):grams(r.pending_gold_995),r.review_required?"—":money(r.pending_cash),h(Button,{small:true,onClick:()=>setViewSale(r)},"View")]}
  const amount=r.account==="GOLD"?grams(r.gold_995):money(r.cash_amount);
  return [dateLabel(r.transaction_date),ledgerDescription(r,ledger.data||[]),h("div",{className:"pm-ref"},r.reference_no||saleNos.get(r.sale_id)||"—",r.reference_no&&saleNos.get(r.sale_id)?h("small",null,saleNos.get(r.sale_id)):null),amount,h(Status,{tone:ledgerEffect(r)==="Review"?"wait":""},ledgerEffect(r)),r.remarks||"—"];
 };
 const empty=tab==="production"&&customerState.error?"Customer order history unavailable.":active.loading?"Loading records…":active.error?"Records unavailable.":"No matching records.";
 return h("section",{className:"pm-panel pm-activity"},h("div",{className:"pm-sectionhead"},h("h2",null,"Party activity"),h("span",{className:"pm-muted"},active.loading?"Loading…":!active.error?number(base.length)+" records":"Unavailable")),
  h("div",{className:"pm-tabs",role:"tablist","aria-label":"Party activity"},TABS.map(([k,v])=>h("button",{key:k,type:"button",role:"tab","aria-selected":tab===k,onClick:()=>{setTab(k);setQ("");setFilter("All");setViewSale(null)}},v))),
  h("div",{className:"pm-filters"},h(Input,{"aria-label":"Search activity",placeholder:"Search reference / order",value:q,onValue:setQ}),h("select",{"aria-label":"Filter activity",value:options.includes(filter)?filter:"All",onChange:e=>setFilter(e.target.value)},options.map(v=>h("option",{key:v,value:v},v))),h("span",{className:"pm-muted"},"Showing "+rows.length+" of "+base.length)),
  tab==="orders"&&role==="user"?h("p",{className:"pm-muted pm-scopenote"},"Customer orders visible to your login."):null,
  tab==="production"&&role!=="admin"?h("p",{className:"pm-muted pm-scopenote"},"Production orders and linked releases available to your login."):null,
  h(ErrorBox,{message:active.error||tab==="production"&&customerState.error||""},h(Button,{small:true,onClick:onRefresh},"Retry")),
  tab==="sales"&&sales.error?h(ErrorBox,{message:"Sale details unavailable: "+sales.error},h(Button,{small:true,onClick:onRefresh},"Retry")):null,
  h(Table,{headers,rows:active.error?[]:rows,render,empty}),
  viewSale?h(Dialog,{title:"Sale details",onClose:()=>setViewSale(null)},h("div",{className:"pm-dialog-body"},
   h("div",{className:"pm-sectionhead"},h("strong",{className:"pm-ref"},viewSale.sale_no),h(Status,{tone:viewSale.review_required?"wait":"good"},viewSale.review_required?"Review required":"Verified sale")),
   h("div",{className:"pm-info"},...[["Date",dateLabel(viewSale.sale_date)],["Mode",SALE_LABEL[saleMap.get(viewSale.sale_id)?.payment_mode]||"—"],["Original gold due (995)",grams(viewSale.original_gold_995)],["Original cash due",money(viewSale.original_cash)],["Gold settled later (995)",grams(viewSale.settled_gold_995)],["Cash settled later",money(viewSale.settled_cash)],["Gold remaining (995)",grams(viewSale.pending_gold_995)],["Cash remaining",money(viewSale.pending_cash)]].map(([a,b])=>h("div",{key:a},h("small",null,a),h("strong",null,b)))),
   viewSale.review_required?h("div",{className:"pm-warning"},"Sale requires review before receiving a settlement."):null),
   h("div",{className:"pm-dialog-foot"},h(Button,{onClick:()=>setViewSale(null)},"Close"),
    h(Button,{disabled:writesBusy||!dueSales(account,"GOLD_SETTLEMENT").some(s=>s.sale_id===viewSale.sale_id),onClick:()=>{entry("GOLD_SETTLEMENT",viewSale.sale_id);setViewSale(null)}},"Receive gold"),
    h(Button,{primary:true,disabled:writesBusy||!dueSales(account,"CASH_SETTLEMENT").some(s=>s.sale_id===viewSale.sale_id),onClick:()=>{entry("CASH_SETTLEMENT",viewSale.sale_id);setViewSale(null)}},"Receive cash"))):null);
}
function PartyPanel({owner,party,role,revision,workspacePosting,refresh,pending,posting,onPost}){
 const account=useLoad(()=>readAccount(owner,party.id),[owner,party.id,revision]);
 const orders=useLoad(()=>readCustomerOrders(owner,party.id),[owner,party.id,revision]);
 const [modal,setModal]=useState(null);
 const entry=(mode="GOLD_ADVANCE",sale="")=>{if(!pending&&!posting&&account.data)setModal({mode,sale})};
 const postingEnabled=workspacePosting&&account.data?.posting_enabled===true;
 return h("div",{className:"pm-detail"},
  h("section",{className:"pm-panel pm-partyhead"},h("div",null,h("h2",null,party.party_name),h("p",{className:"pm-muted"},[party.city,party.mobile||"No mobile",party.gst_no?"GST: "+party.gst_no:""].filter(Boolean).join(" · "))),h("div",{className:"pm-actions"},h(Button,{onClick:()=>setModal({details:true})},"Party details"),h(Button,{primary:true,disabled:!account.data||!!pending||posting,onClick:()=>entry()},"+ Account entry"))),
  h(ErrorBox,{message:account.error},h(Button,{small:true,onClick:refresh},"Retry")),
  h(BalanceCards,{account:account.data}),
  h("div",{className:"pm-account-actions"},MODES.map(([k,v])=>h(Button,{small:true,key:k,disabled:!account.data||!!pending||posting||lockedMode(account.data,k),onClick:()=>entry(k)},v))),
  h("section",{className:"pm-panel pm-orderstrip"},...orderMetrics(orders.data||[]).map(([l,v])=>h("div",{key:l},h("span",null,l),h("strong",null,orders.data?number(v):"—")))),
  h(Activity,{owner,party,role,revision,accountState:account,customerState:orders,entry,onRefresh:refresh,writesBusy:!!pending||posting}),
  modal?.details?h(PartyDetails,{party,onClose:()=>setModal(null)}):modal&&account.data?h(EntryDialog,{owner,party,account:account.data,mode:modal.mode,sale:modal.sale,postingEnabled:postingEnabled&&!pending,onClose:()=>setModal(null),busy:posting,onPost:async(id,p)=>{await onPost(id,p);setModal(null)}}):null);
}
function Workspace({owner}){
 const [revision,setRevision]=useState(0),[selected,setSelected]=useState(""),[search,setSearch]=useState(""),[addOpen,setAddOpen]=useState(false);
 const [notice,setNotice]=useState(""),[postError,setPostError]=useState(""),[posting,setPosting]=useState(false);
 const [pending,setPending]=useState(null),[storageError,setStorageError]=useState(""),[storageReady,setStorageReady]=useState(false);
 const state=useLoad(()=>readWorkspace(owner),[owner,revision]);
 const lock=useRef(false);
 const key=pendingKey(owner);
 function refresh(){setRevision(v=>v+1)}
 const active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[]);
 useEffect(()=>{
  const read=()=>{try{setPending(readPending(localStorage.getItem(key),owner));setStorageError("");setStorageReady(true)}catch(e){setStorageError(errorMessage(e));setStorageReady(false)}};
  read();const listener=e=>{if(e.key===key||e.key===null)read()};window.addEventListener("storage",listener);return()=>window.removeEventListener("storage",listener);
 },[key,owner]);
 useEffect(()=>{const onUnload=e=>{if(lock.current){e.preventDefault();e.returnValue=""}};window.addEventListener("beforeunload",onUnload);return()=>window.removeEventListener("beforeunload",onUnload)},[]);
 const data=state.data,parties=data?.parties||[],party=parties.find(p=>p.id===selected)||parties[0]||null;
 async function submit(partyId,reviewPayload,retry=false){
  if(lock.current||!storageReady)return;lock.current=true;setPosting(true);setPostError("");setNotice("");
  try{
   if(!navigator.locks?.request||!globalThis.crypto?.randomUUID)throw Error("Secure browser locking unavailable. Open this ERP on localhost or HTTPS in Chrome/Edge.");
   await navigator.locks.request(key,{mode:"exclusive",ifAvailable:true},async taken=>{
    if(!taken)throw Error("Another tab is saving an account receipt. Wait and refresh.");
    let record=readPending(localStorage.getItem(key),owner);
    if(retry){if(!record)throw Error("No pending receipt found. Refresh account.");}
    else{
     if(record)throw Error("An account receipt is pending. Resolve that receipt before a new entry.");
     if(!data?.postingEnabled)throw Error("Party accounting posting is disabled.");
     record={owner,partyId,requestId:crypto.randomUUID(),payload:reviewPayload};
     localStorage.setItem(key,JSON.stringify(record));
    }
    setPending(record);
    try{
     const receipt=await post(owner,record);
     const stored=readPending(localStorage.getItem(key),owner);
     if(stored?.requestId!==record.requestId)throw Error("Receipt was confirmed but the recovery record changed. Refresh before entering again.");
     localStorage.removeItem(key);
     if(active.current){setPending(null);setNotice((receipt.already_posted?"Existing receipt confirmed: ":"Receipt saved: ")+LABEL[record.payload.mode]);setSelected(record.partyId);refresh()}
    }catch(e){
     // These exact SQL errors occur only after the idempotency lookup.
     // Existing committed request would already have returned successfully.
     if(knownUnposted(e)&&readPending(localStorage.getItem(key),owner)?.requestId===record.requestId){
      localStorage.removeItem(key);if(active.current){setPending(null);refresh()}
     }
     throw e;
    }
   });
  }catch(e){if(active.current)setPostError(errorMessage(e)+" If confirmation is pending, retry the same receipt; do not enter a duplicate.")}
  finally{lock.current=false;if(active.current)setPosting(false)}
 }
 // During a pending receipt the exact request is recovered globally; refreshing
 // or changing the selected party never substitutes a new payload or UUID.
 return h("main",{className:"pm-page"},
  h("header",{className:"pm-heading"},h("div",null,h("h1",null,"Parties"),h("p",null,"Manage party accounts, orders and sale history.")),h("div",{className:"pm-actions"},h(Button,{disabled:posting||state.loading,onClick:refresh},state.loading?"Refreshing…":"Refresh"),h(Button,{primary:true,disabled:!data?.canAdd||posting||!!pending||!storageReady,onClick:()=>setAddOpen(true)},"+ Add Party"))),
  h(ErrorBox,{message:state.error},h(Button,{small:true,onClick:refresh},"Retry")),
  h(ErrorBox,{message:storageError}),
  data&&!data.postingEnabled?h("div",{className:"pm-warning pm-rollout"},h("strong",null,"Party accounting posting is not activated."),h("span",null,"Read balances and preview entries. Only real party creation is available.")):null,
  h(Notice,null,notice),h(ErrorBox,{message:postError}),
  pending?h("div",{className:"pm-warning pm-recovery"},h("div",null,h("strong",null,"Receipt confirmation pending"),h("p",null,(LABEL[pending.payload.mode]||"Account entry")+" · "+(parties.find(p=>p.id===pending.partyId)?.party_name||pending.partyId)),h("small",null,"Request: "+pending.requestId+". Retry the same receipt to verify it; no new receipt is allowed.")),h(Button,{primary:true,disabled:posting||!storageReady,onClick:()=>submit(null,null,true)},posting?"Checking…":"Retry same receipt")):null,
  h("div",{className:"pm-layout"},
    h("aside",{className:"pm-panel pm-directory"},h("div",{className:"pm-sectionhead"},h("h2",null,"Parties ("+(data?parties.length:"—")+")")),
     h(Input,{"aria-label":"Search parties",placeholder:"Search name, mobile or city",value:search,onValue:setSearch}),
     h("div",{className:"pm-party-list"},parties.filter(p=>searchMatch(search,[p.party_name,p.mobile,p.city])).map(p=>h("button",{type:"button",key:p.id,className:party?.id===p.id?"pm-party-selected":"","aria-pressed":party?.id===p.id,disabled:posting,onClick:()=>setSelected(p.id)},h("span",null,h("strong",null,p.party_name),h("small",null,[p.city,p.mobile||"No mobile"].filter(Boolean).join(" · "))),h("span",{"aria-hidden":"true"},"›"))),
     !parties.length?h("p",{className:"pm-empty"},state.loading?"Loading directory…":state.error?"Directory unavailable.":"No parties added yet."):parties.filter(p=>searchMatch(search,[p.party_name,p.mobile,p.city])).length===0?h("p",{className:"pm-empty"},"No matching parties."):null)),
    party?h(PartyPanel,{key:party.id,owner,party,role:data.role,revision,workspacePosting:data.postingEnabled&&storageReady,refresh,pending,posting,onPost:submit}):h("section",{className:"pm-panel pm-empty-state"},h("h2",null,state.loading?"Loading party accounts…":state.error?"Party directory unavailable":"Start with a party"),h("p",null,state.loading?"Checking live database.":state.error?"Refresh after checking access.":"Add a real customer to see their order history, sale dues and account ledgers."),!state.loading&&!state.error?h(Button,{primary:true,disabled:!data?.canAdd||!!pending||posting||!storageReady,onClick:()=>setAddOpen(true)},"+ Add Party"):null)),
  addOpen?h(AddParty,{owner,onClose:()=>setAddOpen(false),onDone:d=>{setAddOpen(false);setSelected(d.id);setSearch("");setNotice(d.reused?"Existing party selected.":"Party saved & selected.");refresh()}}):null);
}
export default function PartiesPage(){
 const {user,loading}=useRequireAuth();
 if(loading||!user?.id)return h("main",{className:"pm-page"},h("p",{role:"status"},"Checking Party Master access…"));
 return h(Workspace,{owner:user.id,key:user.id});
}
