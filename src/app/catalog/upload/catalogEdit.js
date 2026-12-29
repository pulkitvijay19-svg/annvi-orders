import { CATEGORIES, COLS, safePhoto } from "./catalogModel";
const fields=["unique_id","category","search_code","weight_18kt","die_no","image_url","is_active"];
const text=v=>String(v??"");
const decimalKey=v=>{const s=text(v);if(!/^\d+(\.\d+)?$/.test(s))return s;const [a,b=""]=s.split(".");const tail=b.replace(/0+$/,"");return a.replace(/^0+(?=\d)/,"")+(tail?"."+tail:"")};
export function makeDraft(item){
 return {category:text(item.category),weight_18kt:text(item.weight_18kt),die_no:text(item.die_no),image_url:text(item.image_url)};
}
export function buildEditPatch(item,draft){
 const patch={},old=makeDraft(item);
 if(!CATEGORIES.includes(draft.category)&&draft.category!==old.category)throw Error("Choose a valid category.");
 if(draft.category!==old.category)patch.category=draft.category;
 if(draft.weight_18kt!==old.weight_18kt){
  const w=draft.weight_18kt.trim();
  if(w&&(w.length>30||!/^\d+(\.\d+)?$/.test(w)||!Number.isFinite(Number(w))))throw Error("Enter a valid non-negative 18KT weight or leave blank.");
  if(w===""&&item.weight_18kt!=null)patch.weight_18kt=null;
  else if(w!==""&&(item.weight_18kt==null||decimalKey(w)!==decimalKey(item.weight_18kt)))patch.weight_18kt=w;
 }
 if(draft.die_no!==old.die_no){
  const v=draft.die_no.trim();if(v.length>200)throw Error("Die number must be at most 200 characters.");
  if((v||null)!==item.die_no)patch.die_no=v||null;
 }
 if(draft.image_url!==old.image_url){
  const v=draft.image_url.trim();if(v&&!safePhoto(v))throw Error("Enter a valid HTTPS photo URL or leave blank.");
  if((v||null)!==item.image_url)patch.image_url=v||null;
 }
 return patch;
}
export function statusPatch(item,active){
 if(typeof active!=="boolean")throw Error("Invalid design status.");
 if(item.is_active===active)return {};
 return {is_active:active};
}
// Match the reviewed database snapshot in the same UPDATE statement.
// It is not a read-then-write race; 0 matching rows means the design was
// changed by another user or access was lost. Keep immutable identifiers.
export async function saveCatalogPatch(client,original,patch){
 if(!original?.id)throw Error("Missing design record ID.");
 const allowed=new Set(["category","weight_18kt","die_no","image_url","is_active"]);
 if(!Object.keys(patch).length)throw Error("No changes to save.");
 if(Object.keys(patch).some(k=>!allowed.has(k)))throw Error("Cannot change the design identifier.");
 let q=client.from("sample_items").update(patch).eq("id",original.id);
 for(const key of fields){
  const value=original[key];
  q=value==null?q.is(key,null):q.eq(key,value);
 }
 const {data,error}=await q.select(COLS);
 if(error)throw error;
 if(!Array.isArray(data)||data.length!==1)throw Error("Design changed since you opened it, or you no longer have access. Refresh and open it again.");
 return data[0];
}
