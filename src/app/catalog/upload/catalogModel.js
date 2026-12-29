export const CATEGORIES = ["Ladies Ring","Gents Ring","Earrings","Baby Tops","Pendant","Pendant Set","Tanmaniya","Har Set","Bali","Bangles","Bracelet","Kada","Mangalsutra","Nosepin","Others"];
export const COLS = "id,unique_id,category,search_code,weight_18kt,die_no,image_url,is_active";
export const HEADERS = ["Design No","18kt Weight","Die No","Image URL"];
const aliases = [
  ["design no","design no.","unique id","unique_id"],
  ["18kt weight","weight_18kt"],
  ["die no","die no.","die_no","die"],
  ["image url","image_url","photo url"],
];
const norm = v => String(v ?? "").trim().toLowerCase();
const clean = v => String(v ?? "").trim();
const nullable = v => clean(v) || null;
const decimalKey = v => {const t=String(v);if(!/^\d+(\.\d+)?$/.test(t))return t;const [whole,fraction=""]=t.split(".");return (whole.replace(/^0+(?=\d)/,"")||"0")+(fraction.replace(/0+$/,"")?"."+fraction.replace(/0+$/,""):"");};
export const searchCode = v => clean(v).match(/(\d{3})$/)?.[1] || "";
export const hasPhoto = r => Boolean(clean(r.image_url));
export const formatWeight = v => v == null || v === "" ? "—" : Number.isFinite(Number(v)) ? Number(v).toFixed(3) : "—";
export function safePhoto(v) {
  if (!v || v.length > 2048 || /\s/.test(v)) return false;
  try { const u = new URL(v); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; }
}
export function parseSheet(formatted, raw = formatted) {
  if (!formatted.length) throw Error("Empty worksheet.");
  const headers = formatted[0].map(norm);
  const matches = aliases.map(group => headers.map((h,i)=>group.includes(h)?i:-1).filter(i=>i>=0));
  if (!matches[0].length) throw Error("Missing Design No / Unique ID column.");
  if (matches.some(m=>m.length>1)) throw Error("Duplicate or ambiguous column headings.");
  const ix = matches.map(m=>m[0] ?? -1);
  const rows=[];
  for (let i=1;i<formatted.length;i++) {
    const row=formatted[i] || [];
    if (!row.some(v=>clean(v))) continue;
    const w=ix[1]<0?"":raw[i]?.[ix[1]];
    rows.push({line:i+1,unique_id:clean(row[ix[0]]),weight_18kt:nullable(typeof w==="number"?w:row[ix[1]]),die_no:nullable(row[ix[2]]),image_url:nullable(row[ix[3]])});
  }
  if (!rows.length) throw Error("No data rows found.");
  if (rows.length>1000) throw Error("Maximum 1,000 rows per file. Split the file and review each part.");
  return rows;
}
export function evaluate(rows,category,catalog){
  const known=new Map(), counts=new Map();
  for(const item of catalog){const k=norm(item.unique_id);known.set(k,[...(known.get(k)||[]),item]);}
  for(const r of rows){const k=norm(r.unique_id);counts.set(k,(counts.get(k)||0)+1);}
  return rows.map(r=>{
    const matches=known.get(norm(r.unique_id))||[],old=matches[0],issues=[];
    if(!r.unique_id||r.unique_id.length>200)issues.push("Missing or oversized Design No.");
    if(!CATEGORIES.includes(category))issues.push("Choose category");
    if(counts.get(norm(r.unique_id))>1)issues.push("Duplicate ID in file");
    if(matches.length>1)issues.push("Existing ID collision");
    if(old && old.unique_id!==r.unique_id)issues.push("Existing ID uses different spelling/case");
    if(old && old.category!==category)issues.push("Category conflict: "+old.category);
    if(r.weight_18kt!==null && (r.weight_18kt.length>30||!/^\d+(\.\d+)?$/.test(r.weight_18kt)||!Number.isFinite(Number(r.weight_18kt))))issues.push("Invalid 18KT weight");
    if(r.die_no?.length>200)issues.push("Die no. too long");
    if(r.image_url && !safePhoto(r.image_url))issues.push("Invalid HTTPS photo URL");
    const item={unique_id:r.unique_id,category,weight_18kt:r.weight_18kt??old?.weight_18kt??null,die_no:r.die_no??old?.die_no??null,image_url:r.image_url??old?.image_url??null};
    const changes=old?[r.weight_18kt!==null && (old.weight_18kt==null||decimalKey(old.weight_18kt)!==decimalKey(r.weight_18kt))?"18KT weight":null,r.die_no!==null&&old.die_no!==r.die_no?"Die no.":null,r.image_url!==null&&old.image_url!==r.image_url?"Photo URL":null].filter(Boolean):[];
    const expected=old?{id:old.id,category:old.category,weight_18kt:old.weight_18kt==null?null:Number(old.weight_18kt),die_no:old.die_no??null,image_url:old.image_url??null,search_code:old.search_code??null,is_active:old.is_active??null}:null;
    return {line:r.line,item,state:issues.length?"Invalid":!old?"New":changes.length?"Update":"Unchanged",detail:issues.join(" · ")||changes.join(", ")||(!old?"New design":"No changes"),payload:{unique_id:r.unique_id,weight_18kt:r.weight_18kt,die_no:r.die_no,image_url:r.image_url,expected}};
  });
}
export function filterCatalog(catalog,{query,category,status,photos}){
 const q=norm(query);
 return catalog.filter(r=>(!q||[r.unique_id,r.search_code,r.die_no].some(v=>norm(v).includes(q)))&&(!category||r.category===category)&&(!status||(status==="active"?r.is_active===true:r.is_active!==true))&&(!photos||(photos==="with")===hasPhoto(r)));
}
