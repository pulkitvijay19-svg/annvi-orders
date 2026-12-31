// All weight and cash calculations use integer milligrams/paise.
export const KARATS=["9KT","14KT","18KT","20KT","22KT","24KT"];
export const TABLE="annvi_direct_tag_prints_v1";
export const COLS="id,tag_id,brand,karat,gross_weight,less_weight,net_weight,stone_charges,weight_source,operator_name,created_at,updated_at,status,result_note";
export const STATUS={REQUESTED:"Unconfirmed",SENT:"Sent to printer",CHECK:"Check printer",NOT_SENT:"Not sent"};
export const INDIA="Asia/Kolkata";
export const fmtG=n=>Number(n).toFixed(3);
export const fmtR=n=>Number(n).toFixed(2);
export const msg=e=>e?.message||String(e||"Unknown error");
function scaled(v,places,required=false,max=Number.MAX_SAFE_INTEGER){
  const raw=String(v??"").trim();
  if(!raw)return required?null:0;
  if(!new RegExp("^\\d+(?:\\.\\d{0,"+places+"})?$").test(raw))return null;
  const [w,f=""]=raw.split(".");
  const n=Number(w)*10**places+Number(f.padEnd(places,"0"));
  return Number.isSafeInteger(n)&&n<=max?n:null;
}
export const mg=(v,required=false)=>scaled(v,3,required,99999999);
export const paise=v=>scaled(v,2,false,9999999999);
export function indiaDate(now=new Date()){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:INDIA,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  return Object.fromEntries(parts.map(x=>[x.type,x.value]));
}
export function newTagId(now=new Date()){
  const p=indiaDate(now);
  const r=globalThis.crypto.getRandomValues(new Uint32Array(1))[0]%10000000;
  return "AGD"+p.year.slice(-2)+p.month+p.day+String(r).padStart(7,"0");
}
export const newDraft=()=>({brand:"Annvi Gold",karat:"18KT",gross:"",less:"0.000",stone:"0",tagId:newTagId(),source:"MANUAL"});
export function validate(d){
 const brand=String(d.brand??"").trim(),qr=String(d.tagId??"").trim(),gw=mg(d.gross,true),lw=mg(d.less),sc=paise(d.stone),nw=gw!==null&&lw!==null&&gw>=lw?gw-lw:null;
 const errors=[];
 if(!brand||brand.length>32||/[^ -~]|[,~^]/.test(brand))errors.push("Enter a printer-safe brand (1–32 ASCII characters; no comma, ^ or ~).");
 if(!KARATS.includes(d.karat))errors.push("Select a valid karat.");
 if(gw===null||gw<=0)errors.push("Gross weight must be positive, with up to 3 decimals.");
 if(lw===null||gw!==null&&lw>=gw)errors.push("Less weight must be non-negative and smaller than gross weight (up to 3 decimals).");
 if(sc===null)errors.push("Stone charges must be non-negative, with up to 2 decimals.");
 if(!/^[A-Za-z0-9._-]{1,16}$/.test(qr))errors.push("Tag ID must be 1–16 letters, digits, dots, dashes or underscores.");
 const record=errors.length?null:{tag_id:qr,brand,karat:d.karat,gross_weight:(gw/1000).toFixed(3),less_weight:(lw/1000).toFixed(3),stone_charges:(sc/100).toFixed(2),weight_source:d.source==="SCALE"?"SCALE":"MANUAL"};
 return {errors,record,gw,lw,nw,sc};
}
export function payloadFromRow(row){
 return {qr:row.tag_id,brand:row.brand,karat:row.karat,gw:fmtG(row.gross_weight),lw:fmtG(row.less_weight),sc:Number(row.stone_charges),nw:fmtG(row.net_weight)};
}
// HM-V2-01 reports fresh, connected and ageMs. Reject legacy or stale values.
export function scaleReading(data,started,ended){
 const age=Number(data?.ageMs),raw=data?.weight,weight=mg(raw,true),elapsed=Math.max(0,ended-started);
 if(data?.ok!==true||data?.connected!==true||data?.fresh!==true||data.ageMs==null||!Number.isFinite(age)||age<0||age+elapsed>=3000||weight===null)return null;
 return {weight:(weight/1000).toFixed(3),port:data.port||"",validUntil:ended+3000-age-elapsed};
}
export function printerStatus(data){
 return data?.ok===true&&data.status==="running"?{ready:data.busy===false,busy:data.busy===true,share:data.printerShare||"GodexG500"}:null;
}
export function resultOf(httpStatus,data){
 // Only explicit HM busy rejection is guaranteed not dispatched. Anything else is uncertain on failure.
 if(httpStatus>=200&&httpStatus<300&&data?.ok===true)return {status:"SENT",result_note:"Bridge accepted label for the Windows printer share."};
 if(httpStatus===409&&data?.ok===false)return {status:"NOT_SENT",result_note:"Print bridge busy or stopping; request rejected before submission."};
 return {status:"CHECK",result_note:("No reliable printer confirmation. Check physical printer and queue before retry. "+String(data?.message||"")).slice(0,500)};
}
export function dateLowerBound(period,now=new Date()){
 if(period==="all")return null;
 const p=indiaDate(now);
 const midnight=Date.parse(p.year+"-"+p.month+"-"+p.day+"T00:00:00+05:30");
 return new Date(midnight-(period==="7"?6*86400000:0)).toISOString();
}
export function historyDate(v){return new Intl.DateTimeFormat("en-IN",{timeZone:INDIA,day:"2-digit",month:"short",year:"2-digit",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(v));}
export function safeSearch(q){return String(q||"").trim().replace(/[^A-Za-z0-9._-]/g,"").slice(0,16).replace(/_/g,"\\_");}
// Strict order: reserve once before printing; never retry physical job; record outcome once.
export async function executeDirectPrint({record,checkPrinter,reserve,send,finish}){
 const ready=await checkPrinter();
 if(!ready)throw Error("Print bridge is not ready. No label was sent.");
 let row;
 try{row=await reserve(record)}
 catch(e){throw Error("History reservation failed. No label was sent by this request. "+(e?.code==="23505"?"This Tag ID already exists in history; use a new ID only if a new label is intended.":msg(e)))}
 if(!row?.id||row.tag_id!==record.tag_id||row.status!=="REQUESTED")throw Error("History reservation not confirmed. No label was sent.");
 let outcome;
 try{outcome=await send(payloadFromRow(row))}
 catch(e){outcome={status:"CHECK",result_note:("Print response unavailable. Check printer/queue before retry. "+msg(e)).slice(0,500)}}
 try{
  const updated=await finish(row.id,outcome);
  if(!updated||updated.status!==outcome.status)throw Error("History outcome not confirmed.");
  return {row:updated,outcome,saved:true};
 }catch(e){return {row,outcome,saved:false,saveError:msg(e)}}
}
