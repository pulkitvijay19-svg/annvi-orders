import {supabase} from "../../../lib/supabaseClient";
import {BUCKET,ORDER_TABLE,ITEM_TABLE,IMAGE_TABLE,reconcileOrders,totals,status} from "./customerOrderModel";
import {progressShape,mergeProgressOrders,mergeProgressDetail} from "./customerProgressModel";
export async function readAll(makeQuery) {
  const rows=[],seen=new Set();let expected=null;
  for(let page=0;page<250;page++){
    const r=await makeQuery().range(rows.length,rows.length+199);
    if(r.error)throw r.error;
    if(!Array.isArray(r.data)||r.data.length>200)throw Error("Invalid database response.");
    if(Number.isInteger(r.count)&&r.count>=0){
      if(expected!==null&&expected!==r.count)throw Error("Data changed during loading. Refresh.");
      expected=r.count;
    }
    for(const item of r.data){if(!item.id||seen.has(item.id))throw Error("Data changed during loading. Refresh.");seen.add(item.id);rows.push(item);}
    if(expected!==null){if(rows.length===expected)return rows;if(rows.length>expected||!r.data.length)throw Error("Incomplete database response.");}
    else if(r.data.length<200)return rows;
  }
  throw Error("Read limit reached. Contact administrator.");
}
export async function rpc(name,args){
  const r=await supabase.rpc(name,args);if(r.error)throw r.error;return r.data;
}
export async function checkActor(userId){
  const r=await supabase.auth.getUser();if(r.error)throw r.error;if(r.data?.user?.id!==userId)throw Error("Login changed. Reload and sign in again.");
}
export async function bookingStatus(){
  const d=await rpc("co_get_status_v1");
  if(!d||typeof d.booking_enabled!=="boolean"||!["admin","staff","user"].includes(d.role)||d.image_bucket!==BUCKET||d.can_book!==d.booking_enabled||d.visibility!==(d.role==="user"?"own":"all"))throw Error("Customer Orders backend status unavailable.");
  return d;
}
export function readMasters(){
  return Promise.all([
    readAll(()=>supabase.from("parties").select("id,party_name,mobile",{count:"exact"}).eq("is_active",true).order("party_name").order("id")),
    readAll(()=>supabase.from("sample_items").select("id,unique_id,category,search_code,weight_18kt,die_no",{count:"exact"}).eq("is_active",true).order("unique_id").order("id"))
  ]);
}
export async function addParty(userId,p){
  await checkActor(userId);
  const d=await rpc("co_add_party_v1",{p_party_name:p.name.trim(),p_mobile:p.mobile.trim()||null,p_city:p.city.trim()||null,p_address:p.address.trim()||null,p_gst_no:p.gst.trim()||null});
  if(!d?.id||!d?.party_name)throw Error("Party confirmation unavailable. Refresh the party list before retrying.");
  return d;
}
export async function uploadImage(userId,{file,path}){
  await checkActor(userId);
  const r=await supabase.storage.from(BUCKET).upload(path,file,{upsert:false,contentType:file.type});
  if(r.error)throw r.error;
  if(r.data?.path!==path)throw Error("Image upload confirmation unavailable.");
}
export async function postBooking(userId,pending){
  await checkActor(userId);
  const data=await rpc("co_create_order_v1",{p_request_id:pending.requestId,p_payload:pending.payload});
  if(!data?.customer_order_id||!data?.order_no)throw Error("Booking confirmation unavailable. Verify the same request.");
  return data;
}
export async function lookupBooking(userId,requestId){
  await checkActor(userId);
  const data=await rpc("co_get_booking_request_v1",{p_request_id:requestId});
  if(typeof data?.posted!=="boolean"||data.posted&&(!data.customer_order_id||!data.order_no))throw Error("Booking confirmation unavailable.");
  return data;
}
export async function readOrders(){
  const orders=await readAll(()=>supabase.from(ORDER_TABLE).select("id,order_no,party_name,customer_mobile,customer_reference,order_type,priority,delivery_date,created_at,created_by_name",{count:"exact"}).order("created_at",{ascending:false}).order("id",{ascending:false}));
  const progress=progressShape(await rpc("cd_get_progress_v1",{p_customer_order_id:null}));
  if(progress.tracking_enabled)return {orders:mergeProgressOrders(orders,progress),trackingEnabled:true};
  if(!orders.length)return {orders:[],trackingEnabled:false};
  const items=await readAll(()=>supabase.from(ITEM_TABLE).select("id,customer_order_id,quantity,pending_production_qty,in_production_qty,ready_for_delivery_qty,delivered_qty",{count:"exact"}).order("id"));
  return {orders:reconcileOrders(orders,items),trackingEnabled:false};
}
export async function readOrder(id){
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||""))throw Error("Invalid customer order reference.");
  const r=await supabase.from(ORDER_TABLE).select("*").eq("id",id).maybeSingle();
  if(r.error)throw r.error;if(!r.data)throw Error("Customer order not found or not accessible.");
  const [items,images]=await Promise.all([
    readAll(()=>supabase.from(ITEM_TABLE).select("*",{count:"exact"}).eq("customer_order_id",id).order("line_no").order("id")),
    readAll(()=>supabase.from(IMAGE_TABLE).select("id,customer_order_item_id,storage_path,original_name",{count:"exact"}).eq("customer_order_id",id).order("created_at").order("id"))
  ]);
  const progress=progressShape(await rpc("cd_get_progress_v1",{p_customer_order_id:id}));
  if(progress.tracking_enabled)return {...r.data,...mergeProgressDetail(r.data,items,progress),images,trackingEnabled:true};
  const p=totals(items);return {...r.data,items,images,totals:p,status:status(p),trackingEnabled:false};
}
export async function imageUrl(userId,path){
  await checkActor(userId);
  const r=await supabase.storage.from(BUCKET).createSignedUrl(path,120);
  if(r.error)throw r.error;if(!r.data?.signedUrl)throw Error("Image unavailable.");
  return r.data.signedUrl;
}
