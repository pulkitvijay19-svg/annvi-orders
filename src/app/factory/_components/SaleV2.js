"use client";
import {createElement as h,useState,useEffect,useCallback,useRef} from "react";
import Link from "next/link";
import {supabase} from "../../../lib/supabaseClient";
import {useRequireAuth} from "../../../lib/useRequireAuth";
import MobileBottomNav from "../../../components/MobileBottomNav";
import {planInputKey,choiceRows,keepChoicesBefore,checkPlan,verifyTrackingReceipt,candidateLabel,demoPlan,demoReceipt} from "./customerSaleTracking";

const ROOT="/factory/sale-v2/dashboard";
const ui={
 main:"min-h-screen bg-[#f1f5f3] px-3 pb-24 pt-5 text-[#172d2b] md:px-6 [color-scheme:light]",
 card:"overflow-hidden rounded-xl border border-[#d9e4df] bg-white text-[#172d2b] shadow-sm",
 body:"space-y-4 p-4 md:p-5",
 head:"flex items-center justify-between gap-2 border-b border-[#d9e4df] px-4 py-3.5 text-lg font-bold",
 input:"min-h-12 w-full min-w-0 rounded-lg border border-[#becdc6] bg-white px-3 py-2.5 text-base font-semibold text-[#172d2b] placeholder:text-[#64756d] focus:outline-none focus:ring-2 focus:ring-[#78ad97] disabled:bg-[#eef2ef] disabled:text-[#53645c]",
 primary:"inline-flex min-h-11 items-center justify-center rounded-lg bg-[#17634e] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#10503e] disabled:cursor-not-allowed disabled:bg-[#d4ddd8] disabled:text-[#53645c]",
 secondary:"inline-flex min-h-11 items-center justify-center rounded-lg border border-[#bdcec5] bg-white px-4 py-2.5 text-sm font-bold text-[#224c3b] hover:bg-[#edf5ef] disabled:opacity-50",
 danger:"inline-flex min-h-11 items-center justify-center rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50 disabled:opacity-50",
 calc:"rounded-lg border border-[#d3e3d9] bg-[#eff6f0] p-3 text-[#184d3c]",
 subtle:"text-xs leading-relaxed text-[#506660]",
 error:"rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800",
 notice:"rounded-lg border border-[#e8d5a0] bg-[#fff8e5] px-4 py-3 text-sm text-[#6d511b]",
 badge:"rounded-md bg-[#e3f1e8] px-2.5 py-1 text-sm font-bold text-[#17634e]"
};
const e=(tag,c,...children)=>h(tag,{className:c},...children);
const box=(c,...children)=>e("div",c,...children);
const txt=(c,t)=>e("p",c,t);
const n=v=>Number(v??0);
const present=v=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v));
const fmt=v=>present(v)?(Math.round((Number(v)+Number.EPSILON)*1000)/1000).toFixed(3):"—";
const grams=v=>fmt(v)+" g";
const count=v=>present(v)?String(Number(v)):"—";
const unique=xs=>[...new Set(xs.filter(Boolean))];
const err=x=>x?.message||"Could not load Sale data. Refresh and try again.";
const button=(t,fn,style="secondary",disabled=false,extra={})=>h("button",{type:"button",className:ui[style],onClick:fn,disabled,...extra},t);
const link=(t,href,style="secondary")=>h(Link,{href,className:ui[style]},t);
const href=sample=>ROOT+(sample?"?sample=1":"");
const field=(label,control,hint)=>e("label","block min-w-0",e("span","mb-2 block text-sm font-bold",label),control,hint?txt("mt-1 "+ui.subtle,hint):null);
const input=(value,change,props={})=>h("input",{className:ui.input,value:value??"",onChange:x=>change(x.target.value),...props});
const select=(value,change,options,placeholder,disabled=false)=>h("select",{className:ui.input,value,onChange:x=>change(x.target.value),disabled},placeholder?h("option",{value:""},placeholder):null,...options.map(o=>h("option",{key:o.value,value:o.value},o.label)));
const opts=xs=>xs.map(x=>({value:x,label:x}));
const weight=(label,v,change,unit="g",hint="",disabled=false,placeholder)=>field(label,box("relative",input(v,change,{type:"number",min:0,step:unit==="pcs"?"1":".001",inputMode:unit==="pcs"?"numeric":"decimal",className:ui.input+" pr-14 tabular-nums",placeholder:placeholder??(unit==="pcs"?"0":"0.000"),disabled}),e("span","pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-[#526466]",unit)),hint);
const mini=(l,v)=>box("min-w-0 rounded-lg border border-[#e0e9e3] bg-[#f6f9f6] p-3",txt(ui.subtle,l),e("strong","mt-1 block break-words text-lg tabular-nums",v));
const readout=(l,v,unit="g",hint="")=>box("",box("mb-2 flex justify-between text-sm font-bold",e("span","",l),e("span",ui.subtle,"Auto")),box(ui.calc+" text-xl font-extrabold tabular-nums",v+" ",e("small","text-sm font-normal",unit)),hint?txt("mt-1 "+ui.subtle,hint):null);
const line=(l,v,bold=false)=>box("flex items-center justify-between gap-3 py-2 "+(bold?"border-t border-[#cbded1] font-extrabold":"text-sm"),e("span","",l),e("strong","shrink-0 text-right tabular-nums",v));
const detail=(title,...body)=>e("details",ui.card+" p-4",e("summary","cursor-pointer text-sm font-bold",title),box("mt-3 space-y-3",...body));
const table=(headers,rows)=>box("overflow-x-auto",e("table","w-full min-w-[440px] text-sm",e("thead","text-left text-xs text-[#506660]",e("tr","",...headers.map(t=>e("th","p-2",t)))),e("tbody","",...rows.map((r,i)=>h("tr",{key:i,className:"border-t border-[#e4ebe6]"},...r.map((v,j)=>h("td",{key:j,className:"p-2 align-middle"},v)))))));
function unwrap(r){if(r.error)throw r.error;return r.data}
async function all(make){const out=[];for(let start=0;;start+=200){const a=unwrap(await make().range(start,start+199))||[];out.push(...a);if(a.length<200)return out}}

const PURITY={"9KT":38,"14KT":59,"18KT":76,"20KT":84,"22KT":92};
const money=v=>present(v)?"₹ "+Number(v).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2}):"—";
const numText=v=>String(v??"").trim();
const pow10=d=>10n**BigInt(d);
// Integer milli-grams, paise and hundredths of a percent; no binary floating
// arithmetic in billing. Match SL-V2-02's round-half-up group totals.
function decimal(v,d,required=false){
 const s=numText(v);
 if(!s)return required?null:0n;
 if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)||s.length>32)return null;
 const [a,b=""]=s.split(".");
 if(b.slice(d).replace(/0/g,""))return null;
 const k=BigInt(a||"0")*pow10(d)+BigInt((b.slice(0,d)+"0".repeat(d)).slice(0,d)||"0");
 return k<1000000000000n*pow10(d)?k:null;
}
const roundDiv=(a,b)=>(a+b/2n)/b;
const decNum=(x,d)=>Number(x)/10**d;
const mg=v=>decimal(v,3,true);
const paise=v=>decimal(v,2,true);
const nonneg=x=>x>0n?x:0n;
const keyFor=(category,karat)=>JSON.stringify([category,karat]);
function blank(){return {payment_mode:"CASH",billing_basis:"995",gold_rate_999:"",gold_rate_995:"",
 received_999:"0.000",received_995:"0.000",advance_995:"0.000",cash_received:"0",
 labour_charges:"0",huid_charges:"0",remarks:""}}
function stockValid(i){
 return !!i?.id&&/^AG[0-9A-F]{12}$/.test(i.tag_id)&&i.qr_value===i.tag_id&&!!PURITY[i.karat]&&
  !!String(i.category||"").trim()&&mg(i.gross_weight)!==null&&mg(i.gross_weight)>0n&&
  mg(i.less_weight)!==null&&mg(i.net_weight)!==null&&mg(i.gross_weight)-mg(i.less_weight)===mg(i.net_weight)&&paise(i.stone_charges)!==null;
}
function sumStock(rows){
 return rows.reduce((a,i)=>({pieces:a.pieces+1,gross:a.gross+(mg(i.gross_weight)??0n),less:a.less+(mg(i.less_weight)??0n),
 net:a.net+(mg(i.net_weight)??0n),stone:a.stone+(paise(i.stone_charges)??0n)}),{pieces:0,gross:0n,less:0n,net:0n,stone:0n});
}
function compute(cart,waste,d,party){
 const map=new Map();
 for(const i of cart){
  if(!stockValid(i))throw Error("Invalid jewellery weight or QR.");
  const k=keyFor(i.category,i.karat);
  if(!map.has(k))map.set(k,{key:k,category:i.category,karat:i.karat,karat_percent:PURITY[i.karat],rows:[]});
  map.get(k).rows.push(i);
 }
 const groups=[...map.values()].sort((a,b)=>a.category.localeCompare(b.category)||a.karat.localeCompare(b.karat)).map(g=>{
  const s=sumStock(g.rows),w=decimal(waste[g.key],2)??0n,p=BigInt(g.karat_percent)*100n+w,raw=s.net*p;
  return {...g,pieces:s.pieces,gross_weight:decNum(s.gross,3),less_weight:decNum(s.less,3),net_weight:decNum(s.net,3),
   stone_charges:decNum(s.stone,2),wastage_percent:decNum(w,2),
   gold999mg:roundDiv(raw,10000n),gold995mg:roundDiv(raw*1000n,10000n*995n),netmg:s.net,wastebps:w};
 });
 const s=sumStock(cart),g999=groups.reduce((a,g)=>a+g.gold999mg,0n),g995=groups.reduce((a,g)=>a+g.gold995mg,0n),
  avg=s.net?roundDiv(groups.reduce((a,g)=>a+g.netmg*g.wastebps,0n),s.net):0n;
 const z=(field,dp)=>decimal(d[field],dp)??0n;
 const cashMode=d.payment_mode==="CASH",goldMode=d.payment_mode==="GOLD",kt999=d.billing_basis==="999";
 const rate=kt999?z("gold_rate_999",2):z("gold_rate_995",2);
 const r999=cashMode?0n:z("received_999",3),r995=cashMode?0n:z("received_995",3),advance=cashMode?0n:z("advance_995",3),
  equiv=roundDiv(r999*1000n,995n)+r995,remaining=nonneg(g995-equiv-advance),extra=cashMode?0n:nonneg(equiv-g995);
 const cashGold=goldMode?0n:cashMode?(kt999?g999:g995):kt999?(equiv+advance===0n?g999:roundDiv(remaining*995n,1000n)):remaining;
 const rawCash=cashGold*rate,charges=s.stone+z("labour_charges",2)+z("huid_charges",2),
  goldAmount=roundDiv(rawCash,100000n),cashBill=roundDiv(rawCash+charges*1000n,100000n),cashReceived=z("cash_received",2),
  pendingCash=nonneg(cashBill*100n-cashReceived);
 return {groups:groups.map(g=>({key:g.key,category:g.category,karat:g.karat,karat_percent:g.karat_percent,wastage_percent:g.wastage_percent,
   pieces:g.pieces,gross_weight:g.gross_weight,less_weight:g.less_weight,net_weight:g.net_weight,stone_charges:g.stone_charges,
   gold_999:decNum(g.gold999mg,3),gold_995:decNum(g.gold995mg,3),tag_ids:g.rows.map(i=>i.tag_id).join(", ")})),
  totals:{pieces:s.pieces,gross_weight:decNum(s.gross,3),less_weight:decNum(s.less,3),net_weight:decNum(s.net,3),
   stone_charges:decNum(s.stone,2),gold_999:decNum(g999,3),gold_995:decNum(g995,3),average_wastage:decNum(avg,2),
   cash_gold_weight:decNum(cashGold,3),gold_amount:Number(goldAmount),cash_bill:Number(cashBill),
   pending_gold_995:goldMode?decNum(remaining,3):0,pending_cash:decNum(pendingCash,2),
   extra_gold_advance_995:decNum(extra,3),remaining_gold_995_before_cash:decNum(remaining,3)},
  received_995_equivalent:decNum(equiv,3),checks:{g995,equiv,advance,cashBill,cashReceived,rate,available:decimal(party?.available_advance_995,3)??0n}};
}
function validate(cart,waste,d,party){
 if(!party?.party_id)return "Select a party.";
 if(!cart.length)return "Scan at least one item.";
 if(cart.length>500||new Set(cart.map(i=>i.id)).size!==cart.length||cart.some(i=>!stockValid(i)))return "Invalid or duplicate tag.";
 if(!["CASH","GOLD","MIXED"].includes(d.payment_mode)||!["999","995"].includes(d.billing_basis))return "Select billing mode and basis.";
 for(const i of cart){const p=decimal(waste[keyFor(i.category,i.karat)],2,true);if(p===null||p>10000n)return "Enter wastage % for every category and karat (0 if none)."}
 for(const k of ["gold_rate_999","gold_rate_995","cash_received","labour_charges","huid_charges"]){
  if(decimal(d[k],2)===null)return "Enter valid non-negative cash values (up to 2 decimals).";
 }
 for(const k of ["received_999","received_995","advance_995"]){
  if(decimal(d[k],3)===null)return "Enter valid non-negative gold weights (up to 3 decimals).";
 }
 if(numText(d.remarks).length>2000)return "Remarks too long.";
 const c=compute(cart,waste,d,party).checks;
 if(d.payment_mode!=="GOLD"&&c.rate<=0n)return "Enter the selected 999 / 995 gold rate.";
 if(d.payment_mode==="CASH"&&["received_999","received_995","advance_995"].some(k=>(decimal(d[k],3)??0n)>0n))return "Use Mixed mode to receive gold.";
 if(c.advance>0n&&(party.advance_review_required||c.advance>c.available||c.advance>nonneg(c.g995-c.equiv)))return "Advance adjustment exceeds available advance or remaining gold bill.";
 if(c.cashReceived>c.cashBill*100n)return "Cash received exceeds bill. Record excess separately.";
 return "";
}
function payload(cart,waste,d){
 const keys=new Map(cart.map(i=>[keyFor(i.category,i.karat),i]));
 return {item_ids:cart.map(i=>i.id),wastage:[...keys.values()].map(i=>({category:i.category,karat:i.karat,percent:String(waste[keyFor(i.category,i.karat)])})),
  ...d};
}
function sampleData(){
 const parties=[{id:"demo-p1",party_name:"Demo Jewellers",mobile:"9000000001",city:"Kota",available_advance_995:3.500},
  {id:"demo-p2",party_name:"Sample Gold House",mobile:"9000000002",city:"Bhopal",available_advance_995:0},
  {id:"demo-p3",party_name:"Example Ornaments",mobile:"9000000003",city:"Jaipur",available_advance_995:1.250}];
 const mk=(id,category,karat,gross,less,stone,batch)=>({id:"demo-"+id,tag_id:"AG"+id.toString(16).toUpperCase().padStart(12,"0"),
  qr_value:"AG"+id.toString(16).toUpperCase().padStart(12,"0"),category,karat,brand:"Annvi Gold",
  gross_weight:gross,less_weight:less,net_weight:decNum(mg(gross)-mg(less),3),stone_charges:stone,batch_no:batch,status:"IN_STOCK",sale_id:null});
 const items=[mk(1,"Ring","18KT","2.400","0.050","12.50","CB-DEMO-01"),mk(2,"Ring","18KT","2.300","0.050","10","CB-DEMO-01"),
  mk(3,"Pendant","20KT","3.150","0.100","20","CB-DEMO-02"),mk(4,"Ring","14KT","1.850","0.050","8","CB-DEMO-03"),
  mk(5,"Earring","22KT","3.500","0.200","30","CB-DEMO-04"),mk(6,"Pendant","9KT","2.000","0.010","0","CB-DEMO-05")];
 return {parties,items,sales:[],gate:{sale_v2_enabled:false,tag_print_v2_enabled:false,customer_tracking_enabled:true,in_stock_pieces:items.length}};
}
function sampleParty(data,id){
 const p=data.parties.find(p=>p.id===id);
 if(!p)return null;
 return {party_id:p.id,party_name:p.party_name,party_mobile:p.mobile,available_advance_995:p.available_advance_995,advance_review_required:false};
}
function sampleScan(data,qr){
 const i=data.items.find(x=>x.qr_value===qr);
 if(!i||i.status!=="IN_STOCK"||i.sale_id)throw Error("QR not found or already sold.");
 if(!stockValid(i))throw Error("Invalid tag data.");
 return i;
}
function samplePost(data,party,cart,waste,d){
 const current=sampleParty(data,party.party_id);
 if(!current)throw Error("Select a valid party.");
 const stock=cart.map(i=>sampleScan(data,i.qr_value));
 if(stock.some((i,j)=>i.id!==cart[j].id))throw Error("Stock changed.");
 const failure=validate(stock,waste,d,current);if(failure)throw Error(failure);
 const result=compute(stock,waste,d,current),t=result.totals,sale_no="SALE-DEMO-"+String(data.sales.length+1).padStart(3,"0");
 const available=decimal(current.available_advance_995,3)-result.checks.advance+mg(t.extra_gold_advance_995);
 const sale={sale_no,party:current,items:stock,groups:result.groups,totals:t,payment_mode:d.payment_mode,billing_basis:d.billing_basis,
  gold_rate_999:d.gold_rate_999,gold_rate_995:d.gold_rate_995,received_999:d.received_999,received_995:d.received_995,
  received_995_equivalent:result.received_995_equivalent,advance_995:d.advance_995,
  cash_received:d.cash_received,labour_charges:d.labour_charges,huid_charges:d.huid_charges,
  remarks:d.remarks,available_advance_after_995:decNum(available,3),sold_pieces:stock.length};
 sale.whatsapp_message=["ANNVI GOLD",sale_no,"Party: "+current.party_name,...sale.groups.map(g=>g.category+" · "+g.karat+" | "+g.pieces+" pcs | Net "+fmt(g.net_weight)+" g | Wastage "+g.wastage_percent+"% | Gold 995 "+fmt(g.gold_995)+" g"),
  "Total net: "+fmt(t.net_weight)+" g","Gold 999: "+fmt(t.gold_999)+" g","Gold 995: "+fmt(t.gold_995)+" g","Payment: "+d.payment_mode+" · "+d.billing_basis,
  "Received 999: "+fmt(d.received_999)+" g","Received 995: "+fmt(d.received_995)+" g","Cash bill: "+money(t.cash_bill),
  "Pending gold (995): "+fmt(t.pending_gold_995)+" g","Pending cash: "+money(t.pending_cash)].join("\n");
 const ids=new Set(stock.map(i=>i.id));
 const items=data.items.map(i=>ids.has(i.id)?{...i,status:"SOLD",sale_id:sale_no,sold_to_party:current.party_name}:i);
 const parties=data.parties.map(p=>p.id===current.party_id?{...p,available_advance_995:decNum(available,3)}:p);
 return {data:{...data,parties,items,sales:[...data.sales,sale]},sale};
}
async function loadLive(){
 const [gate,parties,items,progress]=await Promise.all([
  supabase.rpc("get_sale_v2_status").then(unwrap),
  all(()=>supabase.from("parties").select("id,party_name,mobile,city").eq("is_active",true).order("party_name").order("id")),
  all(()=>supabase.from("finished_inventory").select("id,status,net_weight,stone_charges").order("id")),
  supabase.rpc("cd_get_progress_v1",{p_customer_order_id:null}).then(unwrap)]);
 if(!gate||typeof gate.sale_v2_enabled!=="boolean")throw Error("Sale V2 status unavailable; verify installation.");
 if(typeof progress?.tracking_enabled!=="boolean")throw Error("Customer tracking status unavailable. Refresh before posting.");
 return {gate:{...gate,customer_tracking_enabled:progress.tracking_enabled},parties,items,sales:[]};
}
async function fetchPlan(sample,partyId,cart,choices,previousSales=[]){
 const d=sample?demoPlan(partyId,cart,choices,previousSales):unwrap(await supabase.rpc("cd_plan_sale_v1",{
   p_party_id:partyId,p_item_ids:cart.map(i=>i.id),p_choices:choiceRows(cart,choices)}));
 return checkPlan(d,partyId,cart,choices);
}
function matchesQuote(local,server){
 if(!server?.quote_key||!server.totals||!Array.isArray(server.groups))return false;
 const a=local.totals,b=server.totals;
 for(const k of Object.keys(a)){
  const dp=k==="pieces"?0:["stone_charges","average_wastage","gold_amount","cash_bill","pending_cash"].includes(k)?2:3;
  const x=decimal(a[k],dp,true),y=decimal(b[k],dp,true);if(x===null||y===null||x!==y)return false;
 }
 const x=mg(local.received_995_equivalent),y=mg(server.received_995_equivalent);if(x===null||y===null||x!==y)return false;
 if(local.groups.length!==server.groups.length)return false;
 return local.groups.every(x=>{
  const y=server.groups.find(y=>y.category===x.category&&y.karat===x.karat);
  return !!y&&Number(y.pieces)===x.pieces&&mg(y.gold_999)===mg(x.gold_999)&&mg(y.gold_995)===mg(x.gold_995)&&decimal(y.wastage_percent,2,true)===decimal(x.wastage_percent,2,true);
 });
}

// Request IDs must survive a reload or an ambiguous network response.
// Sale uses a per-user, persistent pending request for the exact reviewed quote.
const pendingKey=id=>"annvi-sale-v2-pending:"+id;
const allowedRpc=new Set(["post_sale_v2"]);
function isDefinitive(error){
 const code=String(error?.code||"");
 return /^[0-9A-Z]{5}$/.test(code)&&!["08","57","58","XX"].some(x=>code.startsWith(x));
}
function validJob(job){
 return !!job&&allowedRpc.has(job.rpc)&&typeof job.args?.p_request_id==="string"&&
 /^[0-9a-f-]{36}$/i.test(job.args.p_request_id)&&typeof job.args.p_party_id==="string"&&/^[0-9a-f-]{36}$/i.test(job.args.p_party_id)&&
 typeof job.args.p_payload?.quote_key==="string"&&job.args.p_payload.quote_key.length>0&&
 Array.isArray(job.args.p_payload.item_ids)&&job.args.p_payload.item_ids.length>0;
}
function readPending(id){
 const raw=window.localStorage.getItem(pendingKey(id));
 if(!raw)return null;
 const job=JSON.parse(raw);if(!validJob(job))throw Error("Pending request data is invalid. Contact supervisor before posting.");
 return job;
}
function usePosting(userId,sample){
 const [pending,setPending]=useState(null),[ready,setReady]=useState(false),
  [busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState(""),[result,setResult]=useState(null);
 const lock=useRef(false);
 useEffect(()=>{
  if(sample){setReady(true);setPending(null);return}
  function sync(){try{setPending(readPending(userId));setReady(true)}catch(x){setReady(false);setError(err(x))}}
  sync();const listener=e=>{if(e.key===pendingKey(userId)||e.key===null)sync()};
  window.addEventListener("storage",listener);return()=>window.removeEventListener("storage",listener);
 },[userId,sample]);
 async function send(job,onSaved,isRetry){
  if(sample||lock.current||!ready||!validJob(job))return;
  lock.current=true;setBusy(true);setMessage("");setError("");setResult(null);
  let stored=false,confirmed=false;
  try{
   const existing=readPending(userId);
   if(existing&&(existing.rpc!==job.rpc||JSON.stringify(existing.args)!==JSON.stringify(job.args))){setPending(existing);throw Error("Resolve the previous pending request first.")}
   if(!existing&&isRetry)throw Error("Pending request already cleared. Refresh and check the saved result.");
   window.localStorage.setItem(pendingKey(userId),JSON.stringify(job));stored=true;setPending(job);
   const response=await supabase.rpc(job.rpc,job.args);
   if(response.error){
    if(isDefinitive(response.error)&&!/request ID (?:was )?already used|request ID reused|pending request belongs/i.test(response.error.message||"")){
     // SQL rejected the request. The transaction was rolled back.
     if(JSON.stringify(readPending(userId))===JSON.stringify(job))window.localStorage.removeItem(pendingKey(userId));
     setPending(null);stored=false;
    }
    throw response.error;
   }
   const data=response.data;
   if(data?.success!==true||data.request_id!==job.args.p_request_id||data.party?.party_id!==job.args.p_party_id||data.quote_key!==job.args.p_payload.quote_key||!data.sale_id||!data.sale_no||typeof data.whatsapp_message!=="string"||!data.totals||!Array.isArray(data.items)||data.items.length!==job.args.p_payload.item_ids.length||data.sold_pieces!==data.items.length||!sameIds(data.items.map(i=>i.id),job.args.p_payload.item_ids))throw Error("Posting outcome not confirmed. Retry the same request ID.");
   if(!verifyTrackingReceipt(data.customer_tracking,job.args.p_payload))throw Error("Customer delivery receipt not confirmed. Retry the same request ID.");
   confirmed=true;
   if(JSON.stringify(readPending(userId))===JSON.stringify(job))window.localStorage.removeItem(pendingKey(userId));
   setPending(null);stored=false;setResult(data);
   setMessage("Sale saved · Selected tags marked SOLD"+(data.already_posted?" (already saved; no duplicate)":""));
   try{await onSaved?.(data)}catch(x){setError("Saved successfully. Refresh the page: "+err(x))}
  }catch(x){
   setError(confirmed?"Saved successfully; pending request could not be cleared. Retry the same request or contact supervisor.":stored?err(x)+" · Retry the same request to verify the outcome.":err(x));
  }finally{lock.current=false;setBusy(false)}
 }
 function submit(rpc,args,onSaved){
  if(sample||!ready||busy||pending||lock.current)return;
  try{
   const id=globalThis.crypto?.randomUUID?.();
   if(!id)throw Error("Secure browser context and valid request ID required.");
   return send({rpc,args:{...args,p_request_id:id}},onSaved,false)
  }catch(x){setError(err(x))}
 }
 function retry(onSaved){if(pending)return send(pending,onSaved,true)}
 return {pending,ready,busy,message,error,result,submit,retry};
}
function PostingStatus({post,onSaved}){
 return box("space-y-2",post.message?txt(ui.calc+" text-sm font-semibold",post.message):null,
 post.error?txt(ui.error,post.error):null,
 post.pending?box("rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950",
  e("strong","","Pending sale confirmation"),txt("mt-1","Do not bill these tags again. Retry the same request to verify the saved sale."),
  button(post.busy?"Checking…":"Retry same request",()=>post.retry(onSaved),"secondary",post.busy||!post.ready)):null);
}







function sameIds(a,b){
 return a.length===b.length&&new Set(a).size===a.length&&new Set(b).size===b.length&&a.every(id=>b.includes(id));
}
function verifiedQuote(local,quoted,cart,partyId,req){
 if(!matchesQuote(local,quoted)||quoted.party?.party_id!==partyId||!Array.isArray(quoted.items)||
    !sameIds(quoted.items.map(i=>i.id),req.item_ids)||quoted.payment_mode!==req.payment_mode||
    quoted.billing_basis!==req.billing_basis||String(quoted.remarks??"")!==String(req.remarks??""))return false;
 for(const k of ["gold_rate_999","gold_rate_995","cash_received","labour_charges","huid_charges","received_999","received_995","advance_995"]){
   const dp=["received_999","received_995","advance_995"].includes(k)?3:2;
   if(decimal(quoted[k],dp,true)!==decimal(req[k],dp))return false;
 }
 return cart.every(i=>{
  const j=quoted.items.find(j=>j.id===i.id);
  return j&&j.tag_id===i.tag_id&&j.qr_value===i.qr_value&&j.category===i.category&&j.karat===i.karat&&
   ["gross_weight","less_weight","net_weight"].every(k=>mg(i[k])===mg(j[k]))&&
   decimal(i.stone_charges,2)===decimal(j.stone_charges,2);
 });
}
const saleEnabled=gate=>gate?.sale_v2_enabled===true;
const postingLocked=post=>!post.ready||post.busy||!!post.pending;

const card=(title,body,right)=>box(ui.card,e("div",ui.head,e("h2","text-lg font-extrabold text-[#112725]",title),right||null),box(ui.body,body));
const metrics=(arr,cols="md:grid-cols-4")=>box("grid grid-cols-2 gap-2 "+cols,...arr.map(([l,v])=>mini(l,v)));
const inputMoney=(label,v,on,disabled=false)=>field(label,box("relative",input(v,on,{type:"number",step:".01",min:0,inputMode:"decimal",className:ui.input+" pr-9 tabular-nums",placeholder:"0.00",disabled}),e("span","pointer-events-none absolute right-3 inset-y-0 flex items-center text-sm text-[#526466]","₹")));
const taxField=(label,v,on,disabled=false)=>weight(label,v,on,"g","",disabled);
function TrackingCell({i,tracking,disabled}){
 const row=tracking.plan?.items.find(x=>x.inventory_id===i.id);
 if(!row)return txt(ui.subtle,tracking.error?"Review unavailable":"Checking…");
 if(row.mode==="UNLINKED")return txt("text-xs text-[#506660]","Normal stock sale");
 if(row.mode==="AUTO"){
  const c=row.candidates[0];
  return box("min-w-[155px]",e("strong","block text-xs text-[#17634e]",c.customer_order_no+" · Auto"),txt(ui.subtle,c.sample_unique_id||c.design_reference||"Line "+c.line_no));
 }
 const selected=tracking.choices[i.id]||"";
 return box("min-w-[220px]",txt("mb-1 text-xs font-bold "+(row.mode==="SELECT_REQUIRED"?"text-amber-800":"text-[#17634e]"),row.mode==="SELECT_REQUIRED"?"Choose customer order / design":"Selected customer order"),
  h("select",{className:ui.input+" min-h-9 py-1 text-xs font-normal",value:selected,"aria-label":"Customer order for "+i.tag_id,disabled:disabled||tracking.loading,onChange:x=>tracking.choose(i.id,x.target.value)},
   h("option",{value:""},"Select matching line"),...row.candidates.map(c=>h("option",{key:c.release_item_id,value:c.release_item_id},candidateLabel(c)+" · "+c.available_qty+" left"))));
}
function itemTable(rows,onRemove,onAdd,disabled=false,tracking=null){
 if(!rows.length)return txt("text-sm text-[#526466]","No items scanned yet.");
 return box("overflow-x-auto",e("table","min-w-[650px] w-full text-sm",
  e("thead","text-left text-xs text-[#526466]",e("tr","",...["Tag / Item","KT","GW (g)","LW (g)","NW (g)","SC (₹)",...(tracking?["Customer order"]:[]),""].map(t=>e("th","p-2 whitespace-nowrap",t)))),
  e("tbody","",...rows.map(i=>h("tr",{key:i.id,className:"border-t border-[#e4ebe6]"},
   e("td","px-2 py-3",e("strong","block text-xs",i.tag_id),txt("mt-1 text-xs text-[#526466]",i.category)),
   e("td","p-2",e("span",ui.badge,i.karat)),e("td","p-2 tabular-nums",fmt(i.gross_weight)),e("td","p-2 tabular-nums",fmt(i.less_weight)),
   e("td","p-2 font-bold tabular-nums",fmt(i.net_weight)),e("td","p-2 tabular-nums",money(i.stone_charges)),
   ...(tracking?[e("td","p-2",h(TrackingCell,{i,tracking,disabled}))]:[]),
   e("td","p-2",onAdd?button("Add",()=>onAdd(i.qr_value),"secondary",false,{className:ui.secondary+" min-h-9 px-3 py-1"}):
     button("Remove",()=>onRemove(i.id),"danger",disabled,{className:ui.danger+" min-h-9 px-3 py-1"})))))));
}
function CartCard({cart,onRemove,result,disabled,tracking}){
 const t=result.totals;
 return card("Sale items",box("space-y-4",metrics([["Pieces",t.pieces+" pcs"],["Gross weight",grams(t.gross_weight)],
  ["Less weight",grams(t.less_weight)],["Net weight",grams(t.net_weight)],["Stone charges",money(t.stone_charges)]],"lg:grid-cols-5"),
  tracking&&cart.length?box("flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#d9e4df] bg-[#f6f9f6] p-2.5",
   box("text-xs",e("strong","text-sm","Customer order matching"),txt(ui.subtle,tracking.plan?
    tracking.plan.linked_pieces+" linked · "+tracking.plan.unlinked_pieces+" stock sale · "+tracking.plan.unresolved_pieces+" need selection":
    tracking.error?"Matching unavailable; no sale can be posted until reviewed.":"Checking scanned tags…")),
   button("Refresh matches",tracking.retry,"secondary",disabled||tracking.loading,{className:ui.secondary+" min-h-9 py-1"}),
   Object.keys(tracking.choices).length?button("Clear selections",tracking.clear,"secondary",disabled||tracking.loading,{className:ui.secondary+" min-h-9 py-1"}):null):null,
  tracking?.error?txt(ui.error,tracking.error):null,
  !tracking&&cart.length?txt(ui.subtle,"Customer order delivery tracking not active. Existing sale flow remains available."):null,
  itemTable(cart,onRemove,null,disabled,tracking),txt(ui.calc+" text-sm",t.pieces+" to sell · Unselected pieces remain in stock.")),e("span",ui.badge,cart.length+" selected"));
}
function Billing({groups,totals,waste,change,disabled}){
 return card("Category-wise billing",box("space-y-3",...groups.map(g=>h("div",{key:g.key,className:"space-y-3 rounded-lg border border-[#d9e4df] bg-[#f8faf9] p-3"},
  box("flex items-center justify-between gap-3",box("min-w-0",e("strong","block text-base text-[#17392e]",g.category+" · "+g.karat),txt(ui.subtle,g.pieces+" pcs · "+grams(g.net_weight)+" net · Base karat "+g.karat_percent+"%")),
   box("w-[117px] shrink-0",field("Wastage %",box("relative",input(waste[g.key]??"",v=>change(g.key,v),{type:"number",min:0,max:100,step:".01",inputMode:"decimal",className:ui.input+" pr-8",placeholder:"0",disabled}),e("span","pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-[#526466]","%"))))),
  metrics([["999 Gold",grams(g.gold_999)],["995 Gold",grams(g.gold_995)],["Stone charges",money(g.stone_charges)]],"min-[650px]:grid-cols-3"))),
  box(ui.calc,line("Total 999 Gold",grams(totals.gold_999),true),line("Total 995 Gold",grams(totals.gold_995),true),line("Average wastage",Number(totals.average_wastage).toFixed(2)+" %"))));
}
function Payment({d,setD,party,result,onSave,busy,error,saveDisabled=false}){
 const mode=d.payment_mode,t=result.totals,cash=mode==="CASH",gold=mode==="GOLD";
 const change=(k,v)=>setD(p=>({...p,[k]:v}));
 const changeMode=v=>setD(p=>({...p,payment_mode:v,...(v==="CASH"?{received_999:"0.000",received_995:"0.000",advance_995:"0.000"}:{})}));
 // Tailwind uses statically discoverable class names for each grid variant.
 const modeBtns=box("grid grid-cols-3 gap-2",...[[ "CASH","Cash Billing"],["GOLD","Gold Billing"],["MIXED","Gold + Cash"]].map(([id,label])=>h("button",{type:"button",key:id,disabled:busy,onClick:()=>changeMode(id),className:"min-h-11 rounded-lg border px-2 py-2 text-xs font-bold sm:text-sm "+(id===mode?"border-[#17634e] bg-[#17634e] text-white":"border-[#d5e1db] bg-[#f2f6f4] text-[#344a42]")},label)));
 const basisBtns=box("grid grid-cols-2 gap-2",...["999","995"].map(id=>h("button",{type:"button",key:id,disabled:busy,onClick:()=>change("billing_basis",id),className:"min-h-10 rounded-lg border px-2 py-2 text-sm font-bold "+(id===d.billing_basis?"border-[#17634e] bg-[#17634e] text-white":"border-[#d5e1db] bg-white text-[#344a42]")},id+" Gold")));
 const bill=box("min-w-0",box("border-b border-[#d9e4df] bg-[#f3f6f4] px-4 py-3",e("h3","font-extrabold","↗ Bill")),
  box("space-y-4 p-4",box("space-y-2",txt("text-sm font-bold","Gold billing basis"),basisBtns),
   !gold?box("grid grid-cols-2 gap-3",inputMoney("999 rate / g",d.gold_rate_999,v=>change("gold_rate_999",v),busy),inputMoney("995 rate / g",d.gold_rate_995,v=>change("gold_rate_995",v),busy)):null,
   box("grid grid-cols-2 gap-3",inputMoney("Labour charges",d.labour_charges,v=>change("labour_charges",v),busy),inputMoney("HUID charges",d.huid_charges,v=>change("huid_charges",v),busy)),
   box(ui.calc,line("Stone charges",money(t.stone_charges)),line("Gold amount",money(t.gold_amount)),
    cash?null:line("Gold bill ("+d.billing_basis+")",grams(d.billing_basis==="999"?t.gold_999:t.gold_995)),
    line("Total cash bill",money(t.cash_bill),true))));
 const received=box("min-w-0",box("border-b border-[#d9e4df] bg-[#e7f3eb] px-4 py-3",e("h3","font-extrabold","↙ Received")),
  box("space-y-4 p-4",!cash?box("space-y-4",txt(ui.calc+" text-sm font-bold","Advance available · "+grams(party?.available_advance_995)+" (995)"),
   party?.advance_review_required?txt(ui.notice,"Advance requires ledger review before adjustment."):null,
   taxField("Advance adjusted (995)",d.advance_995,v=>change("advance_995",v),busy||party?.advance_review_required),
   box("grid grid-cols-2 gap-3",taxField("999 gold received",d.received_999,v=>change("received_999",v),busy),taxField("995 gold received",d.received_995,v=>change("received_995",v),busy)),
   box(ui.calc,line("Total received equivalent (995)",grams(result.received_995_equivalent),true))):null,
   inputMoney("Cash received",d.cash_received,v=>change("cash_received",v),busy),
   box(ui.calc,!cash?line("Extra gold advance (995)",grams(t.extra_gold_advance_995)):null,
    !cash&&d.billing_basis==="999"?line("Pending gold (999 equiv.)",grams(decNum(roundDiv((mg(t.pending_gold_995)??0n)*995n,1000n),3))):null,
    !cash?line("Pending gold (995)",grams(t.pending_gold_995),true):null,line("Pending cash",money(t.pending_cash),true)),
   result.checks.cashReceived>result.checks.cashBill*100n?txt(ui.error,"Cash received exceeds bill."):null));
 return card("Payment & delivery",box("space-y-4",modeBtns,box("grid overflow-hidden rounded-lg border border-[#d9e4df] md:grid-cols-2 md:divide-x md:divide-[#d9e4df]",bill,received),
  field("Remarks",h("textarea",{className:ui.input+" min-h-20 font-normal",rows:2,value:d.remarks,maxLength:2000,placeholder:"Optional",disabled:busy,onChange:x=>change("remarks",x.target.value)})),
  error?txt(ui.error,error):null,
  box("flex justify-end",button(busy?"Checking…":"Save Sale / Delivery →",onSave,"primary",busy||saveDisabled,{className:ui.primary+" w-full sm:w-auto"}))));
}
function Modal({title,children,close,confirm,confirmLabel="Confirm",disabled=false}){
 const ref=useRef(null);
 useEffect(()=>{if(title&&!ref.current?.open)ref.current?.showModal();if(!title&&ref.current?.open)ref.current.close()},[title]);
 return h("dialog",{ref,onCancel:close,onClick:x=>{if(x.target===ref.current)close()},className:"m-auto max-h-[88vh] w-[min(94vw,540px)] overflow-auto rounded-xl border border-[#d2ded6] bg-white p-0 text-[#172d2b] shadow-2xl backdrop:bg-black/45 [color-scheme:light]"},
 title?box("",e("h2","border-b border-[#d9e4df] bg-white p-5 text-xl font-extrabold text-[#112725]",title),box("space-y-3 bg-white p-5 text-[#172d2b]",children),
 box("flex flex-wrap justify-end gap-2 border-t border-[#d9e4df] bg-white p-4",button("Cancel",close),button(confirmLabel,confirm,"primary",disabled))):null);
}
function Receipt({sale,close,sample=false}){
 const [message,setMessage]=useState("");
 const t=sale.totals;
 async function copy(){try{await navigator.clipboard.writeText(sale.whatsapp_message);setMessage("Copied.")}catch{setMessage("Copy unavailable. Select the text below.")}}
 return card(sale.sale_no,box("space-y-4",box(ui.calc,e("strong","text-lg","Sale saved · "+sale.party.party_name),txt(ui.subtle,sample?"Sample only · selected tags marked SOLD":"Saved to live stock and sale records"+(sale.already_posted?" · verified existing sale":""))),
  metrics([["Sold pieces",t.pieces+" pcs"],["Net weight",grams(t.net_weight)],["999 gold",grams(t.gold_999)],["995 gold",grams(t.gold_995)],
   ["Cash bill",money(t.cash_bill)],["Pending cash",money(t.pending_cash)],["Pending gold (995)",grams(t.pending_gold_995)],["Advance after (995)",grams(t.available_advance_after_995??sale.available_advance_after_995)]],"lg:grid-cols-4"),
  sale.customer_tracking?box(ui.calc+" text-sm",e("strong","","Customer order delivery"),txt("mt-1",sale.customer_tracking.linked_pieces+" pieces credited · "+sale.customer_tracking.unlinked_pieces+" normal stock sale")):null,
  e("details","rounded-lg border border-[#d9e4df] p-3",e("summary","cursor-pointer text-sm font-bold","Sale / WhatsApp summary"),e("pre","mt-3 whitespace-pre-wrap break-words rounded-lg bg-[#f5f8f6] p-3 text-xs text-[#172d2b]",sale.whatsapp_message),
   button("Copy message",copy),message?txt(ui.subtle,message):null),button("New sale →",close,"primary")));
}
function Camera({open,onDecode,onError}){
 const callback=useRef(onDecode),errorRef=useRef(onError);
 callback.current=onDecode;errorRef.current=onError;
 useEffect(()=>{
  if(!open)return;
  let scanner=null,cancelled=false,started=false,stopping=false,handled=false;
  async function stop(){if(!scanner||!started||stopping)return;stopping=true;try{await scanner.stop()}catch{}try{scanner.clear()}catch{}}
  (async()=>{try{
    const {Html5Qrcode}=await import("html5-qrcode");
    if(cancelled)return;
    scanner=new Html5Qrcode("annvi-sale-v2-camera");
    await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:220,height:220}},value=>{
      if(cancelled||handled)return;handled=true;callback.current(value);
    },()=>{});
    started=true;if(cancelled)await stop();
  }catch(x){if(!cancelled)errorRef.current("Camera unavailable. Use QR scanner or type tag ID. "+(x?.message||""))}})();
  return()=>{cancelled=true;void stop()};
 },[open]);
 return open?box("rounded-lg border border-[#d9e4df] bg-white p-2",h("div",{id:"annvi-sale-v2-camera",className:"mx-auto max-w-md overflow-hidden"})):null;
}
function Shell({sample,gate,refresh,busy,children}){
 return e("main",ui.main,box("mx-auto max-w-[1180px] space-y-4",
  box("flex flex-wrap items-center justify-between gap-3",box("",e("h1","text-2xl font-extrabold text-[#112725] md:text-3xl","Sale / Delivery"),txt("mt-1 text-sm text-[#526466]","Select party, scan tags, enter billing and receive payment.")),
   box("flex gap-2",button("Refresh",refresh,"secondary",busy),link("Factory","/factory"))),
  box("flex flex-wrap items-center justify-between gap-2 text-xs text-[#526466]",e("span","",sample?"Sample preview · No database writes.":saleEnabled(gate)?"Live sale · Posting enabled · Customer delivery tracking "+(gate?.customer_tracking_enabled?"active":"pending activation"):"V2 rollout · Live stock, posting restricted."),
   h("a",{className:"font-bold text-[#17634e] underline",href:href(!sample)},sample?"Return to live data":"Try sample preview")),
  !sample&&!saleEnabled(gate)?txt(ui.notice,"Review live stock and billing. Wait for Sale activation before recording a sale."):null,children),h(MobileBottomNav));
}
function Workspace({sample,data,setData,refresh,busy,loadError,epoch,userId}){
 const [partyId,setPartyId]=useState(""),[q,setQ]=useState(""),[party,setParty]=useState(null),[partyErr,setPartyErr]=useState(""),
  [cart,setCart]=useState([]),[waste,setWaste]=useState({}),[d,setD]=useState(()=>blank()),[qr,setQr]=useState(""),
  [scanOpen,setScanOpen]=useState(false),[scanBusy,setScanBusy]=useState(false),[scanError,setScanError]=useState(""),
  [saveBusy,setSaveBusy]=useState(false),[saveError,setSaveError]=useState(""),[review,setReview]=useState(null),
  [last,setLast]=useState(null),[nextParty,setNextParty]=useState(null);
 const post=usePosting(userId,sample),blocked=!sample&&postingLocked(post);
 const [choices,setChoices]=useState({}),[matchState,setMatchState]=useState({key:"",plan:null,error:"",loading:false}),[matchVersion,setMatchVersion]=useState(0);
 const trackingOn=data?.gate?.customer_tracking_enabled===true;
 const matchKey=planInputKey(partyId,cart,choices);
 const currentMatch=matchState.key===matchKey?matchState:{plan:null,error:"",loading:true};
 const plan=trackingOn?currentMatch.plan:null;
 const trackingReady=!trackingOn||!!plan&&!currentMatch.loading&&!currentMatch.error&&plan.unresolved_pieces===0;
 useEffect(()=>{
   if(!trackingOn||!partyId||!cart.length){setMatchState({key:"",plan:null,error:"",loading:false});return}
   let alive=true;
   setMatchState({key:matchKey,plan:null,error:"",loading:true});
   fetchPlan(sample,partyId,cart,choices,data?.sales).then(p=>{if(alive)setMatchState({key:matchKey,plan:p,error:"",loading:false})},
     x=>{if(alive)setMatchState({key:matchKey,plan:null,error:err(x),loading:false})});
   return()=>{alive=false};
 },[trackingOn,sample,matchKey,matchVersion]);
 function chooseMatch(inventoryId,value){
  if(blocked||scanBusy||saveBusy||review||currentMatch.loading)return;
  setChoices(old=>{const next=keepChoicesBefore(cart,old,inventoryId);if(value)next[inventoryId]=value;return next});
  setSaveError("");
 }
 function retryMatches(){setMatchState({key:"",plan:null,error:"",loading:true});setMatchVersion(x=>x+1);setSaveError("")}
 function clearMatches(){setChoices({});retryMatches()}
 const tracking=trackingOn?{plan,choices,loading:currentMatch.loading,error:currentMatch.error,choose:chooseMatch,retry:retryMatches,clear:clearMatches}:null;
 const scanLock=useRef(false),inputRef=useRef(null),partyRef=useRef(partyId);partyRef.current=partyId;
 const focusQr=()=>setTimeout(()=>inputRef.current?.focus(),20);
 useEffect(()=>{
  setCart([]);setChoices({});setWaste({});setD(blank());setQr("");setScanOpen(false);setReview(null);setSaveError("");setScanError("");setNextParty(null);setParty(null);
  setPartyId(sample&&data?.parties?.length?data.parties[0].id:"");
 },[epoch,sample]);
 useEffect(()=>{
  if(!partyId){setParty(null);setPartyErr("");return}
  let alive=true;setParty(null);setPartyErr("");
  if(sample){setParty(sampleParty(data,partyId));return}
  (async()=>{try{const p=unwrap(await supabase.rpc("get_sale_party_v2",{p_party_id:partyId}));if(alive){if(p?.party_id!==partyId)throw Error("Party context unavailable.");setParty(p)}}catch(x){if(alive)setPartyErr(err(x))}})();
  return()=>{alive=false}
 },[partyId,sample,data,epoch]);
 function changeParty(id){if(id===partyId||scanBusy||saveBusy||blocked||review)return;if(cart.length){setNextParty(id);return}changePartyNow(id)}
 function changePartyNow(id){setPartyId(id);setCart([]);setChoices({});setWaste({});setD(blank());setQr("");setScanError("");setSaveError("");setScanOpen(false);setNextParty(null)}
 function remove(id){if(blocked||saveBusy||scanBusy||review)return;setChoices(old=>keepChoicesBefore(cart,old,id));setCart(old=>old.filter(i=>i.id!==id));setSaveError("");focusQr()}
 async function scan(value){
  const code=String(value||"").trim(),selected=partyId;
  if(scanLock.current||saveBusy||blocked||review)return;
  setScanError("");if(!party||party.party_id!==selected){setScanError("Select a party first.");return}
  if(!code){setScanError("Scan or enter tag ID.");return}if(cart.some(i=>i.qr_value===code||i.tag_id===code)){setScanError("Item already added.");setQr("");focusQr();return}
  if(cart.length>=500){setScanError("Maximum 500 tags in one sale.");return}
  scanLock.current=true;setScanBusy(true);
  try{
   const i=sample?sampleScan(data,code):unwrap(await supabase.rpc("scan_sale_item_v2",{p_party_id:selected,p_qr:code}));
   if(partyRef.current!==selected)return;
   if(!stockValid(i)||i.qr_value!==code)throw Error("QR stock verification failed.");
   setCart(old=>old.some(x=>x.id===i.id)?old:[...old,i]);setQr("");setSaveError("");setScanOpen(false);focusQr();
  }catch(x){setScanError(err(x))}finally{scanLock.current=false;setScanBusy(false)}
 }
 const readyParty=party?.party_id===partyId?party:null;
 const result=compute(cart,waste,d,readyParty);
 async function save(){
  if(scanBusy||saveBusy||blocked||review)return;
  if(!trackingReady){setSaveError("Review all customer order matches before saving.");return}
  const failure=validate(cart,waste,d,readyParty);setSaveError(failure);if(failure)return;
  setSaveBusy(true);setScanOpen(false);
  try{
   const req=payload(cart,waste,d);
   let fresh=null;
   if(trackingOn){
    fresh=await fetchPlan(sample,partyId,cart,choices,data?.sales);
    if(fresh.allocation_key!==plan?.allocation_key||fresh.unresolved_pieces!==0){
     retryMatches();
     throw Error("Customer order matches changed. Review the refreshed matches before saving.");
    }
   }
   if(sample){setReview({totals:result.totals,received_995_equivalent:result.received_995_equivalent,trackingPlan:fresh});return}
   const quoted=unwrap(await supabase.rpc("quote_sale_v2",{p_party_id:partyId,p_payload:req}));
   if(!verifiedQuote(result,quoted,cart,partyId,req))throw Error("Server quote differs from displayed bill. Refresh and review; no data saved.");
   setReview({...quoted,trackingPlan:fresh,request:{p_party_id:partyId,p_payload:{...req,quote_key:quoted.quote_key,
    ...(fresh?{customer_tracking:{choices:choiceRows(cart,choices),allocation_key:fresh.allocation_key}}:{})}}});
  }catch(x){setSaveError(err(x))}finally{setSaveBusy(false)}
 }
 function confirmSample(){
  if(!sample||!review)return;
  try{const r=samplePost(data,readyParty,cart,waste,d);const receipt={...r.sale,...(review.trackingPlan?{customer_tracking:demoReceipt(review.trackingPlan)}:{})};setData({...r.data,sales:[...data.sales,receipt]});setLast(receipt);setReview(null);setCart([]);setChoices({});setWaste({});setD(blank());setQr("");setSaveError("")}
  catch(x){setReview(null);setSaveError(err(x))}
 }
 async function onSaved(sale){
  setLast(sale);setReview(null);setCart([]);setChoices({});setWaste({});setD(blank());setQr("");setScanOpen(false);setSaveError("");setScanError("");
  await refresh();
 }
 function confirmLive(){
  if(sample||!review?.request||!saleEnabled(data?.gate)||blocked||saveBusy||scanBusy)return;
  const request=review.request;
  setReview(null);
  void post.submit("post_sale_v2",request,onSaved);
 }
 function onRefresh(){if(scanBusy||saveBusy||post.busy||review)return;if(cart.length&&!window.confirm("Clear the current unsaved selection and refresh?"))return;refresh()}
 const allParties=data?.parties||[],search=q.trim().toLowerCase(),filtered=allParties.filter(p=>[p.party_name,p.mobile,p.city].join(" ").toLowerCase().includes(search)),
  partyOptions=allParties.filter(p=>p.id===partyId||filtered.includes(p)).map(p=>({value:p.id,label:p.party_name+(p.city?" · "+p.city:"")}));
 const stock=data?.items||[],inStock=stock.filter(i=>i.status==="IN_STOCK"),summary=sumStock(inStock),sold=stock.filter(i=>i.status==="SOLD").length,
  stockComplete=sample||Number(data?.gate?.in_stock_pieces)===inStock.length,availableSample=sample?inStock.filter(i=>!cart.some(c=>c.id===i.id)):[];
 const header=box(ui.card+" grid grid-cols-2 divide-[#d9e4df] md:grid-cols-4 md:divide-x",
  ...[["Party",readyParty?.party_name||"—"],["Mobile",readyParty?.party_mobile||"—"],["Billing",readyParty?"Party-wise QR":"—"],["Available advance (995)",readyParty?grams(readyParty.available_advance_995):"—"]].map(([l,v])=>box("min-w-0 p-4",txt(ui.subtle,l),e("strong","block break-words text-base",v))));
 const scanCard=card("Scan item QR",box("space-y-3",
  box("grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]",
   box("col-span-2 sm:col-span-1",input(qr,setQr,{ref:inputRef,placeholder:"Scan QR / enter tag ID","aria-label":"Tag ID",autoComplete:"off",disabled:!readyParty||scanBusy||saveBusy||blocked||!!review,onKeyDown:x=>{if(x.key==="Enter"){x.preventDefault();void scan(qr)}}})),
   button(scanBusy?"Adding…":"Add",()=>scan(qr),"primary",!readyParty||scanBusy||saveBusy||blocked||!!review),
   button(scanOpen?"Close camera":"Camera",()=>setScanOpen(x=>!x),"secondary",!readyParty||scanBusy||saveBusy||blocked||!!review)),
   scanError?txt(ui.error,scanError):null,
   sample&&scanOpen?box(ui.calc,txt("text-sm font-bold","Demo scan"),box("mt-2 flex flex-wrap gap-2",...availableSample.map(i=>button(i.tag_id,()=>scan(i.qr_value),"secondary",scanBusy)))):null,
   !sample?h(Camera,{open:scanOpen,onDecode:v=>{setScanOpen(false);void scan(v)},onError:m=>{setScanError(m);setScanOpen(false)}}):null,
   sample?detail("Available tags · "+availableSample.length+" pcs (demo select)",itemTable(availableSample,null,scan)):null),
   e("span",ui.badge,sample?"Demo":"QR"));
 return h(Shell,{sample,gate:data?.gate,refresh:onRefresh,busy:busy||scanBusy||saveBusy||post.busy||!!review},
  !sample?h(PostingStatus,{post,onSaved}):null,
  loadError?txt(ui.error,loadError):null,
  last?h(Receipt,{sale:last,sample,close:()=>{setLast(null);focusQr()}}):busy?txt(ui.subtle,"Loading Sale…"):!data?null:
   box("space-y-4",
    box("grid gap-3 min-[661px]:grid-cols-[1fr_1.25fr]",field("Find party",input(q,setQ,{placeholder:"Search party or mobile",disabled:scanBusy||saveBusy||blocked||!!review})),
     field("Select party",select(partyId,changeParty,partyOptions,"Select party",scanBusy||saveBusy||blocked||!!review))),
    partyErr?txt(ui.error,partyErr):partyId&&!readyParty?txt(ui.subtle,"Loading party details…"):null,
    header,
    metrics([["In-stock pieces",sample?inStock.length+" pcs":count(data.gate.in_stock_pieces)+" pcs"],["In-stock net weight",stockComplete?grams(decNum(summary.net,3)):"—"],["In-stock stone charges",stockComplete?money(decNum(summary.stone,2)):"—"],["Sold pieces",stockComplete?sold+" pcs":"—"]]),
    scanCard,h(CartCard,{cart,onRemove:remove,result,tracking,disabled:saveBusy||scanBusy||blocked||!!review}),
    cart.length?h(Billing,{groups:result.groups,totals:result.totals,waste,change:(k,v)=>{setWaste(old=>({...old,[k]:v}));setSaveError("")},disabled:saveBusy||scanBusy||blocked||!!review}):null,
    cart.length?h(Payment,{d,setD,party:readyParty,result,onSave:save,busy:saveBusy||scanBusy||blocked||!!review,error:saveError,saveDisabled:!trackingReady}):null,
    h(Modal,{title:nextParty!==null?"Change party?":null,close:()=>setNextParty(null),confirm:()=>changePartyNow(nextParty),confirmLabel:"Change party"},
      txt("text-sm","Current unsaved sale items will be cleared.")),
    h(Modal,{title:review?"Save sale / delivery?":null,close:()=>setReview(null),confirm:sample?confirmSample:confirmLive,confirmLabel:sample||saleEnabled(data?.gate)?"Confirm sale":"Live posting disabled",disabled:!sample&&(!saleEnabled(data?.gate)||blocked)},
     review?box("space-y-2",e("strong","text-base",readyParty?.party_name||"—"),line("Pieces",count(review.totals.pieces)+" pcs"),line("Net weight",grams(review.totals.net_weight)),
      line("Gold 999 / 995",grams(review.totals.gold_999)+" / "+grams(review.totals.gold_995)),line("Cash bill",money(review.totals.cash_bill),true),
      line("Pending gold (995)",grams(review.totals.pending_gold_995)),line("Pending cash",money(review.totals.pending_cash)),review.trackingPlan?box(ui.calc+" text-sm",
      line("Customer order delivery",review.trackingPlan.linked_pieces+" pcs"),
      line("Normal stock sale",review.trackingPlan.unlinked_pieces+" pcs"),
      txt(ui.subtle,"Only matched tags credit customer delivery.")):null,txt(ui.calc+" text-sm",sample?"Sample only. Simulates a sold tag and advance entry.":saleEnabled(data?.gate)?"Server quote verified. Confirm to save the sale, mark selected tags SOLD, and post any advance adjustment.":"Server quote verified. Sale posting is restricted.")):null)));
}
function Dataset({sample,userId}){
 const [data,setData]=useState(null),[busy,setBusy]=useState(true),[loadError,setLoadError]=useState(""),[epoch,setEpoch]=useState(0),seq=useRef(0);
 const refresh=useCallback(async()=>{const id=++seq.current;setBusy(true);setLoadError("");try{const d=sample?sampleData():await loadLive();if(id===seq.current){setData(d);setEpoch(x=>x+1)}}catch(x){if(id===seq.current){setData(null);setLoadError(err(x))}}finally{if(id===seq.current)setBusy(false)}},[sample]);
 useEffect(()=>{refresh();return()=>{seq.current++}},[refresh]);
 return h(Workspace,{sample,data,setData,refresh,busy,loadError,epoch,userId});
}
export default function SaleV2(){
 const {user,loading}=useRequireAuth(),[sample,setSample]=useState(null);
 useEffect(()=>{setSample(new URLSearchParams(window.location.search).get("sample")==="1")},[]);
 if(loading||!user||sample===null)return e("main",ui.main,"Checking login…");
 return h(Dataset,{key:String(sample)+":"+user.id,sample,userId:user.id});
}
