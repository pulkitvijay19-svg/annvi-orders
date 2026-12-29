// Customer Order booking only. No manufacturing or accounting writes.
export const CATEGORIES=["Ladies Ring","Gents Ring","Earrings","Baby Tops","Pendant","Pendant Set","Tanmaniya","Har Set","Bali","Bangles","Bracelet","Kada","Mangalsutra","Nosepin","Others"];
export const KARATS=["9KT","14KT","18KT","20KT","22KT","24KT"];
export const PRIORITIES=["Normal","Urgent","Super Urgent"];
export const SOURCES=["WhatsApp","Phone","In person","Other"];
export const BUCKET="annvi-customer-order-images";
export const ORDER_TABLE="annvi_customer_orders";
export const ITEM_TABLE="annvi_customer_order_items";
export const IMAGE_TABLE="annvi_customer_order_images";
export const QTY_KEYS=["ordered","pending","production","ready","delivered"];
export const QTY_LABELS=["Ordered","Pending production","In production","Ready","Delivered"];
export const STATUSES=["Pending production","In progress","Ready for delivery","Delivered"];
export const MAX_FILE=10485760;
const TYPES={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif","image/heic":"heic","image/heif":"heif","image/avif":"avif"};
export const ACCEPT=Object.keys(TYPES).join(",");
export function pendingKey(userId){return "annvi-customer-order-v1-pending:"+userId}
export function indiaToday(now=new Date()){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  return ["year","month","day"].map(k=>parts.find(p=>p.type===k).value).join("-");
}
export function dateLabel(value){return value&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value.split("-").reverse().join("-"):"—";}
export const numberLabel=v=>Number(v).toLocaleString("en-IN");
export function blankHeader(){return {party_id:"",order_type:"Single",delivery_date:"",priority:"Normal",received_via:"",customer_reference:"",remarks:""}}
export function blankLine(id){return {id,category:"",design_reference:"",sample_item_id:"",quantity:"",gold_kt:"18KT",approx_weight_g:"",size:"",remarks:"",files:[]}}
export function pieces(v){const n=Number(v);return Number.isSafeInteger(n)&&n>0&&n<=1000000?n:0}
export function validLine(l){return CATEGORIES.includes(l.category)&&KARATS.includes(l.gold_kt)&&pieces(l.quantity)>0}
export function summary(lines){const valid=lines.filter(validLine);return {lines:valid.length,pieces:valid.reduce((n,l)=>n+pieces(l.quantity),0),images:lines.reduce((n,l)=>n+l.files.length,0)}}
export function fileExt(file){
  if(!Object.hasOwn(TYPES,file.type)||file.size<1||file.size>MAX_FILE||!file.name?.trim()||file.name.trim().length>250)throw Error("Select JPEG, PNG, WebP, GIF, HEIC, HEIF or AVIF images, up to 10 MB each (filename up to 250 characters).");
  return TYPES[file.type];
}
const opt=(v,max)=>{const t=String(v??"").trim();if(t.length>max)throw Error("A text field exceeds its allowed length.");return t||null;};
export function prepareBooking(header,lines,parties,samples,userId,requestId,uuid){
  const party=parties.find(p=>p.id===header.party_id);
  if(!party)throw Error("Select an active party.");
  if(!["Single","Bulk"].includes(header.order_type)||!PRIORITIES.includes(header.priority)||header.received_via&&!SOURCES.includes(header.received_via))throw Error("Check order type, priority and source.");
  if(header.delivery_date&&!/^\d{4}-\d{2}-\d{2}$/.test(header.delivery_date))throw Error("Invalid delivery date.");
  if(!lines.length||lines.length>200)throw Error("Enter 1–200 item lines.");
  const uploads=[];
  const items=lines.map((l,i)=>{
    if(!validLine(l))throw Error("Select category, karat and positive whole quantity in line "+(i+1)+".");
    const sample=l.sample_item_id?samples.find(s=>s.id===l.sample_item_id&&s.category===l.category):null;
    if(l.sample_item_id&&!sample)throw Error("Catalogue selection is no longer valid in line "+(i+1)+".");
    let weight=null;
    if(String(l.approx_weight_g).trim()!==""){
      weight=Number(l.approx_weight_g);
      if(!Number.isFinite(weight)||weight<0||weight>1000000000||Math.abs(weight-Number(weight.toFixed(3)))>1e-10)throw Error("Enter weight in grams (up to 3 decimals) in line "+(i+1)+".");
    }
    if(l.files.length>20)throw Error("Maximum 20 images per line.");
    const images=l.files.map(file=>{
      const ext=fileExt(file);
      const path=userId+"/"+requestId+"/"+uuid()+"."+ext;
      uploads.push({file,path});
      return {storage_path:path,original_name:file.name.trim()};
    });
    return {category:l.category,sample_item_id:sample?.id||null,design_reference:sample?null:opt(l.design_reference,300),quantity:pieces(l.quantity),gold_kt:l.gold_kt,approx_weight_g:weight,
      size:header.order_type==="Single"?opt(l.size,100):null,remarks:opt(l.remarks,2000),images};
  });
  if(uploads.length>100)throw Error("Maximum 100 images per order.");
  return {uploads,payload:{party_id:party.id,order_type:header.order_type,delivery_date:header.delivery_date||null,priority:header.priority,received_via:header.received_via||null,customer_reference:opt(header.customer_reference,200),remarks:opt(header.remarks,3000),items}};
}
const count=v=>{if(v===null||v===undefined||v===""||!Number.isSafeInteger(Number(v))||Number(v)<0)throw Error("Invalid customer order quantities.");return Number(v)};
export function lineTotals(l){
  const ordered=count(l.quantity),pending=count(l.pending_production_qty),production=count(l.in_production_qty),ready=count(l.ready_for_delivery_qty),delivered=count(l.delivered_qty);
  if(ordered===0||pending+production+ready+delivered!==ordered)throw Error("Customer order quantity reconciliation failed.");
  return {ordered,pending,production,ready,delivered};
}
export function totals(items){
  if(!Array.isArray(items)||!items.length)throw Error("Customer order items are missing. Refresh and try again.");
  return items.reduce((a,l)=>{const p=lineTotals(l);for(const k of QTY_KEYS)a[k]+=p[k];return a;},{ordered:0,pending:0,production:0,ready:0,delivered:0});
}
export function status(p){
  if(p.delivered===p.ordered)return "Delivered";
  if(p.pending===p.ordered)return "Pending production";
  if(p.pending===0&&p.production===0&&p.ready>0)return "Ready for delivery";
  return "In progress";
}
export function delayed(o,today=indiaToday()){return !!o.delivery_date&&o.delivery_date<today&&o.status!=="Delivered"}
export function matches(o,q,type,s,d,today=indiaToday()){
  const term=q.trim().toLowerCase();
  return (!term||[o.order_no,o.party_name,o.customer_mobile,o.customer_reference].some(v=>String(v||"").toLowerCase().includes(term)))
    &&(type==="All"||type===o.order_type)&&(s==="All"||s===o.status)
    &&(d==="All"||d==="Today"&&o.delivery_date===today||d==="Delayed"&&delayed(o,today));
}
export function reconcileOrders(orders,items){
  const grouped=new Map(orders.map(o=>[o.id,[]]));
  const seen=new Set();
  for(const item of items){if(seen.has(item.id))throw Error("Item list changed during loading. Refresh.");seen.add(item.id);if(grouped.has(item.customer_order_id))grouped.get(item.customer_order_id).push(item);}
  return orders.map(o=>{const p=totals(grouped.get(o.id));return {...o,totals:p,status:status(p)}});
}
export function errorMessage(e){return e?.message||String(e||"Something went wrong.")}
