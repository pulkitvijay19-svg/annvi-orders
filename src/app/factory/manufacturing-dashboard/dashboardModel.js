// Display and filtering only. MD-02 computes the authoritative totals.
export const KARATS = ["24KT","22KT","20KT","18KT","14KT","9KT"];
export const ALLOYS = ["9KT","14KT / 18KT / 20KT","22KT"];
export const TARGETS = KARATS.slice(1);
export const STAGE_LABELS = {
  "Casting":"Casting","Casting Completed":"Casting completed","Magnet":"Magnet",
  "Clubbed In Magnet":"Magnet · Club","Filing Reconciliation":"Filing · Reconcile",
  "Filing":"Filing","Pre Polish":"Pre Polish","Final Repair":"Final Repair",
  "Stone Setting":"Stone Setting","Buff":"Buff","Final Inspection QC":"Final QC",
  "Rhodium / Plating":"Rhodium","Tag Print":"Tag Print"
};

export function numberOrNull(value) {
  if(value===null||value===undefined||typeof value==="boolean"||(typeof value==="string"&&!value.trim())) return null;
  if(typeof value!=="number"&&typeof value!=="string") return null;
  const n=Number(value);
  return Number.isFinite(n)?n:null;
}

export const grams=(value,unit=true)=>{
  const n=numberOrNull(value);
  if(n===null)return "—";
  return (Object.is(n,-0)?0:n).toFixed(3)+(unit?" g":"");
};
export const count=(value)=>{
  const n=numberOrNull(value);
  return n!==null&&Number.isSafeInteger(n)&&n>=0?n.toLocaleString("en-IN"):"—";
};
export const percent=(value)=>{
  const n=numberOrNull(value);
  return n===null?"—":n.toFixed(2)+"%";
};
export function dateLabel(value) {
  if(!value)return "—";
  const d=new Date(value);
  return Number.isFinite(d.getTime())?d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric",timeZone:"Asia/Kolkata"}):"—";
}
export function timeLabel(value) {
  if(!value)return "—";
  const d=new Date(value);
  return Number.isFinite(d.getTime())?d.toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false,timeZone:"Asia/Kolkata"}):"—";
}

const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const countValid=x=>count(x)!=="—";
const numericValid=x=>numberOrNull(x)!==null;
const requiredArray=(x,key)=>{
  if(!Array.isArray(x[key])||x[key].some(r=>!object(r)))throw Error("Invalid dashboard section: "+key);
};
const poolKey=(material,karat)=>material+"|"+karat;
const POOLS=[
  ...KARATS.map(k=>poolKey("Gold",k)),
  ...TARGETS.map(k=>poolKey("Cadmium",k)),
  ...ALLOYS.map(k=>poolKey("Alloy",k)),poolKey("Stones","Common")
];

/** Fail closed on incomplete data. Never silently replace missing values by zero. */
export function validateDashboard(input) {
  if(!object(input)||input.schema_version!=="MD-02"||!Number.isFinite(new Date(input.as_of).getTime()))
    throw Error("Dashboard backend unavailable or version mismatch. Verify MD-02.");
  for(const k of ["integrity","metrics","production","material","loss","buff","electro","alerts"])
    if(!object(input[k]))throw Error("Dashboard section unavailable: "+k);
  for(const key of ["formulas","tracking","stock"])requiredArray(input,key);
  for(const [o,key] of [[input.material,"ghis_by_kt"],[input.loss,"by_kt"],[input.loss,"by_process"],[input.buff,"party_groups"],[input.electro,"by_kt"]])
    requiredArray(o,key);
  for(const k of ["stock_valid","formulas_valid","wip_valid"])
    if(typeof input.integrity[k]!=="boolean")throw Error("Dashboard integrity check unavailable: "+k);
  for(const k of ["active_orders","active_batches","ready_for_sale","pending_clubs","partial_tag_confirmed"])
    if(!countValid(input.metrics[k]))throw Error("Dashboard metric unavailable: "+k);
  for(const k of ["month_orders","today_completed","month_completed","month_tag_runs"])
    if(!countValid(input.production[k]))throw Error("Production metric unavailable: "+k);
  if(!numericValid(input.production.month_tag_gross_weight))throw Error("Final tag weight unavailable.");
  if(!countValid(input.buff.active_count)||!countValid(input.buff.pending_records)||!countValid(input.electro.pending_records))
    throw Error("Recovery counts unavailable.");
  if(numberOrNull(input.buff.active_count)===1&&!object(input.buff.bag))
    throw Error("Active Buff Bag detail unavailable.");
  const keys=input.stock.map(r=>poolKey(r.material,r.karat));
  const stockOK=input.integrity.stock_valid&&keys.length===15&&new Set(keys).size===15&&POOLS.every(k=>keys.includes(k))&&
    input.stock.every(r=>numericValid(r.balance_grams));
  const formulasOK=input.integrity.formulas_valid&&input.formulas.length===5&&new Set(input.formulas.map(r=>r.kt)).size===5&&
    TARGETS.every(k=>input.formulas.some(r=>r.kt===k&&numberOrNull(r.gold_percent)>0&&numberOrNull(r.gold_percent)<=100));
  const seen=new Set();
  for(const r of input.tracking){
    if(typeof r.row_key!=="string"||!r.row_key||seen.has(r.row_key)||!countValid(r.member_count)||numberOrNull(r.member_count)<1)
      throw Error("Tracking response is incomplete or duplicated.");
    seen.add(r.row_key);
  }
  const members=input.tracking.reduce((sum,r)=>sum+Number(r.member_count),0);
  const wipOK=input.integrity.wip_valid&&members===Number(input.metrics.active_batches)&&
    countValid(input.metrics.wip_pieces)&&numericValid(input.metrics.wip_weight)&&numberOrNull(input.metrics.wip_weight)>=0&&
    input.tracking.every(r=>countValid(r.pieces)&&numericValid(r.weight)&&numberOrNull(r.weight)>=0);
  // A failed integrity section is shown as unavailable; the other sections
  // may still be displayed, with a visible alert.
  return {...input,integrity:{...input.integrity,stock_valid:stockOK,formulas_valid:formulasOK,wip_valid:wipOK}};
}

export function stockBalance(snapshot,material,karat) {
  if(!snapshot?.integrity?.stock_valid)return null;
  return numberOrNull(snapshot.stock.find(r=>r.material===material&&r.karat===karat)?.balance_grams);
}

export function trackedRows(snapshot,query="",filter="all") {
  const term=String(query||"").toLowerCase().trim();
  return (snapshot?.tracking||[]).filter(r=>{
    const age=numberOrNull(r.age_days);
    if(filter==="stuck"&&!(age!==null&&age>3))return false;
    if(filter==="priority"&&r.priority!==true)return false;
    if(!term)return true;
    return [r.batch_no,r.order_no,r.party,r.kt,r.status,STAGE_LABELS[r.status]]
      .some(s=>String(s||"").toLowerCase().includes(term));
  });
}

export function alertItems(s) {
  if(!s)return [];
  const a=s.alerts, b=s.buff, e=s.electro;
  const stockHealthy=s.integrity.stock_valid;
  const check=(label,value,active,tag)=>({label,value,active,tag});
  const n=x=>numberOrNull(x);
  const qty=(label,value)=>check(label,count(value),n(value)>0,null);
  return [
    qty("Batches stuck more than 3 days",a.stuck_batches),
    check("Negative inventory balances",stockHealthy?count(a.negative_stock_pools):"Unavailable",!stockHealthy||n(a.negative_stock_pools)>0,null),
    check("Active Buff Bag",n(b.active_count)===1?"Installed":n(b.active_count)===0?"Not installed":count(b.active_count)+" active",n(b.active_count)!==1,"bag"),
    check("Buff recovery below 80%",a.buff_recovery_below_80?"Review":"—",a.buff_recovery_below_80===true,null),
    qty("Pending Buff recovery records",b.pending_records),
    qty("Pending Electro recovery records",e.pending_records),
    check("Stock pool validation",stockHealthy?"OK":"Review",!stockHealthy,null),
    check("Karat formula validation",s.integrity.formulas_valid?"OK":"Review",!s.integrity.formulas_valid,null),
    check("WIP measurement validation",s.integrity.wip_valid?"OK":"Review",!s.integrity.wip_valid,null)
  ];
}

export function lossRows(s) {
  return s?.loss?.by_kt||[];
}
