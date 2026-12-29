import {rpc,checkActor} from "./customerOrderApi";
import {validState,validateReceipt,validatePending} from "./productionReleaseModel";
export async function readReleaseState(userId,order,role){
 await checkActor(userId);
 return validState(await rpc("pr_get_order_state_v1",{p_customer_order_id:order.id}),order,role);
}
export async function postRelease(userId,p){
 validatePending(p,userId,p.orderId);await checkActor(userId);
 const data=await rpc("pr_create_release_v1",{p_request_id:p.requestId,p_customer_order_id:p.orderId,p_payload:p.payload});
 return validateReceipt(data,p);
}
export async function lookupRelease(userId,p){
 validatePending(p,userId,p.orderId);await checkActor(userId);
 const data=await rpc("pr_get_request_v1",{p_request_id:p.requestId});
 if(data?.posted===false)return data;
 return validateReceipt(data,p);
}
