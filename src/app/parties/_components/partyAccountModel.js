export const MODES = [
  ["GOLD_ADVANCE","Gold advance"],
  ["GOLD_SETTLEMENT","Gold against sale"],
  ["CASH_DEPOSIT","Cash deposit"],
  ["CASH_SETTLEMENT","Cash against sale"],
  ["CASH_TO_GOLD","Cash → Gold"],
];
export const LABEL=Object.fromEntries(MODES);
export const TABS=[["orders","Customer orders"],["production","Production orders"],["sales","Sales / Delivery"],["gold","Gold ledger"],["cash","Cash ledger"]];
export const isGold=m=>m==="GOLD_ADVANCE"||m==="GOLD_SETTLEMENT";
export const settlement=m=>m==="GOLD_SETTLEMENT"||m==="CASH_SETTLEMENT";
export const uuid=v=>typeof v==="string"&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(v);
export const errorMessage=e=>e?.message||"Unable to complete the request.";
export function today(){const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(p=>[p.type,p.value]));return parts.year+"-"+parts.month+"-"+parts.day}
export const dateLabel=v=>{if(!v)return "—";if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v.split("-").reverse().join("-");const d=new Date(v);return Number.isNaN(d.getTime())?"—":new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",day:"2-digit",month:"2-digit",year:"numeric"}).format(d).replaceAll("/","-")};
export const number=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?"—":Number(v).toLocaleString("en-IN",{maximumFractionDigits:0});
export const grams=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?"—":Number(v).toLocaleString("en-IN",{minimumFractionDigits:3,maximumFractionDigits:3})+" g";
export const money=v=>v===null||v===undefined||v===""||!Number.isFinite(Number(v))?"—":new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v));
export const emptyForm=(mode="GOLD_ADVANCE",sale="")=>({mode,received_999:"",received_995:"",cash_amount:"",gold_rate_995:"",sale_id:sale,transaction_date:today(),reference_no:"",remarks:""});
export function decimal(value,places,label){
 const s=String(value??"").trim();
 if(!s)return "0";
 if(!new RegExp("^\\d{1,12}(?:\\.\\d{1,"+places+"})?$").test(s)||Number(s)>=1e12)throw Error(label+" requires a nonnegative number with up to "+places+" decimals.");
 return s;
}
export function payload(f){
 if(!LABEL[f.mode])throw Error("Select transaction type.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(f.transaction_date)||f.transaction_date>today())throw Error("Enter a valid transaction date.");
 if(settlement(f.mode)&&!uuid(f.sale_id))throw Error("Select the sale against which payment was received.");
 const gold=isGold(f.mode);
 const out={mode:f.mode,received_999:gold?decimal(f.received_999,3,"999 gold"):"0",received_995:gold?decimal(f.received_995,3,"995 gold"):"0",
 cash_amount:gold?"0":decimal(f.cash_amount,2,"Cash amount"),gold_rate_995:f.mode==="CASH_TO_GOLD"?decimal(f.gold_rate_995,2,"995 rate"):"0",
 sale_id:settlement(f.mode)?f.sale_id:null,transaction_date:f.transaction_date,reference_no:f.reference_no.trim()||null,remarks:f.remarks.trim()||null};
 if(gold&&Number(out.received_999)+Number(out.received_995)<=0)throw Error("Enter the received gold weight.");
 if(!gold&&Number(out.cash_amount)<=0)throw Error("Enter a positive cash amount.");
 if(f.mode==="CASH_TO_GOLD"&&Number(out.gold_rate_995)<=0)throw Error("Enter the manual 995 rate per gram.");
 if((out.reference_no?.length||0)>200||(out.remarks?.length||0)>2000)throw Error("Reference or remarks too long.");
 return out;
}
export function quoteChecked(q,pid,p){
 if(!q||q.party_id!==pid||q.mode!==p.mode||!/^([\da-f]{32})$/i.test(q.quote_key||"")||!q.before||q.before.party_id!==pid||q.sale_id!==p.sale_id||
 q.transaction_date!==p.transaction_date||q.reference_no!==p.reference_no||q.remarks!==p.remarks||
 ["received_999","received_995","cash_amount","gold_rate_995"].some(k=>q[k]===null||q[k]===undefined||!Number.isFinite(Number(q[k]))||Number(q[k])!==Number(p[k]))||
 q.gold_995===null||q.gold_995===undefined||!Number.isFinite(Number(q.gold_995))||Number(q.gold_995)<0)throw Error("Invalid or stale account preview. Refresh and review again.");
 for(const [before,after,flag] of [["gold_advance_995","gold_advance_after_995","gold_review_required"],["cash_deposit","cash_deposit_after","cash_review_required"],["pending_gold_995","pending_gold_after_995","sale_review_required"],["pending_cash","pending_cash_after","sale_review_required"]]){
  if(typeof q.before[flag]!=="boolean"||!(before in q.before)||!(after in q))throw Error("Incomplete account preview.");
  for(const v of [q.before[before],q[after]])if(q.before[flag]===false&&(v===null||v===undefined||v===""||!Number.isFinite(Number(v))||Number(v)<0))throw Error("Incomplete verified balance preview.");
 }
 if(settlement(p.mode)&&q.sale_before?.sale_id!==p.sale_id)throw Error("Selected sale changed. Refresh preview.");
 return q;
}
export function dueSales(account,mode){
 if(!account||account.sale_review_required!==false||!settlement(mode))return [];
 const field=mode==="GOLD_SETTLEMENT"?"pending_gold_995":"pending_cash";
 return account.sales.filter(s=>s.review_required===false&&uuid(s.sale_id)&&s[field]!==null&&s[field]!==undefined&&Number(s[field])>0);
}
export function blockedMode(a,m){
 if(!a)return true;
 if(m==="GOLD_ADVANCE")return a.gold_review_required!==false;
 if(m==="CASH_DEPOSIT")return a.cash_review_required!==false;
 if(m==="CASH_TO_GOLD")return a.gold_review_required!==false||a.cash_review_required!==false;
 return a.sale_review_required!==false;
}
export function progressCounts(r){
 const keys=["ordered","released","pending_production","in_production","ready","delivered"];
 const v={};
 for(const k of keys){if(r?.[k]===null||r?.[k]===undefined||r?.[k]===""||!Number.isSafeInteger(Number(r[k]))||Number(r[k])<0)throw Error("Customer order quantities require reconciliation.");v[k]=Number(r[k])}
 if(r.valid!==true||v.ordered<=0||v.pending_production+v.in_production+v.ready+v.delivered!==v.ordered||v.released!==v.ordered-v.pending_production)throw Error("Customer order quantities require reconciliation.");
 return {...v,status:v.delivered===v.ordered?"Delivered":v.pending_production===v.ordered?"Pending production":v.pending_production===0&&v.in_production===0?"Ready for delivery":"In progress"};
}
export function orderMetrics(rows){
 return [["Open customer orders",rows.filter(r=>r.status!=="Delivered").length],["Ordered pcs",rows.reduce((s,r)=>s+r.ordered,0)],["Pending production",rows.reduce((s,r)=>s+r.pending_production,0)],["In production",rows.reduce((s,r)=>s+r.in_production,0)],["Ready",rows.reduce((s,r)=>s+r.ready,0)],["Delivered",rows.reduce((s,r)=>s+r.delivered,0)]];
}
export function ledgerDescription(row,all){
 const kind=row.entry_type;
 if(kind==="ADVANCE_IN")return all.some(x=>x.request_id&&x.request_id===row.request_id&&x.entry_type==="CASH_CONVERTED")?"Cash → Gold credit":"Gold advance received";
 return ({ADJUSTED:"Advance applied to sale",CASH_DEPOSIT:"Cash deposit",CASH_CONVERTED:"Deposit converted to gold",GOLD_SETTLEMENT:"Gold received against sale",CASH_SETTLEMENT:"Cash received against sale"})[kind]||kind;
}
export function ledgerEffect(row){
 return ({ADVANCE_IN:"Advance +",ADJUSTED:"Advance −",CASH_DEPOSIT:"Deposit +",CASH_CONVERTED:"Deposit −",GOLD_SETTLEMENT:"Gold due −",CASH_SETTLEMENT:"Cash due −"})[row.entry_type]||"Review";
}
export const pendingKey=userId=>"annvi:party-account-v1:pending:"+userId;
export function readPending(raw,owner){
 if(!raw)return null;
 const p=JSON.parse(raw);
 if(p.owner!==owner||!uuid(p.requestId)||!uuid(p.partyId)||!LABEL[p.payload?.mode]||!/^([\da-f]{32})$/i.test(p.payload?.quote_key||""))throw Error("Stored receipt recovery record is invalid. Contact administrator.");
 return p;
}
export const confirmed=(d,p)=>d?.success===true&&d.request_id===p.requestId&&d.party_id===p.partyId&&d.mode===p.payload.mode&&d.quote_key===p.payload.quote_key;
export const knownUnposted=e=>e?.code==="P0001"&&["Party accounting posting not activated.","Party accounting activation security checks incomplete.","Account quote changed; refresh and review."].includes(e.message);
