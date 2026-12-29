// Old Dashboard's order statistics, kept as separate order metrics.
export function indiaDate(date=new Date()) {
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const part=type=>parts.find(p=>p.type===type)?.value;
  return [part("year"),part("month"),part("day")].join("-");
}
const norm=v=>String(v||"").trim().toLowerCase();
export function orderStats(orders,today=indiaDate()) {
  const terminal=o=>["delivered","cancelled","canceled"].includes(norm(o.status));
  return {
    total:orders.length,
    pending:orders.filter(o=>!terminal(o)).length,
    todayDelivery:orders.filter(o=>o.delivery_date===today).length,
    delayed:orders.filter(o=>o.delivery_date&&o.delivery_date<today&&!terminal(o)).length,
    ready:orders.filter(o=>norm(o.status)==="ready").length,
    urgent:orders.filter(o=>["urgent","super urgent"].includes(norm(o.priority))).length
  };
}
const number=v=>v===null||v===undefined||v===""?0:Number(v);
export function orderTotals(order) {
  if(!Array.isArray(order?.order_items))return {pieces:null,weight:null};
  let pieces=0,weight=0;
  for(const item of order.order_items){
    const p=number(item.quantity),w=number(item.approx_weight);
    if(!Number.isFinite(p)||!Number.isFinite(w))return {pieces:null,weight:null};
    pieces+=p;weight+=w;
  }
  return {pieces,weight};
}
export const ORDER_LINKS=[
 ["total","total_orders","/orders"],
 ["pending","pending","/orders?status=Pending"],
 ["todayDelivery","today_delivery","/orders?date=Today"],
 ["delayed","delayed","/orders?date=Delayed"],
 ["ready","ready","/orders?status=Ready"],
 ["urgent","urgent","/orders?priority=Urgent%20%2B%20Super%20Urgent"]
];

// The existing production order list retains all original status and priority
// values. The two aggregate choices match the Dashboard's existing counts.
export const PRODUCTION_STATUS_OPTIONS = [
  "All","Pending","New","Approved","In Production","Stone Setting","Polish/QC",
  "Ready","Dispatched","Delivered","Hold","Cancelled"
];
export const PRODUCTION_PRIORITY_OPTIONS = ["All","Normal","Urgent","Super Urgent","Urgent + Super Urgent"];
export const PRODUCTION_DATE_OPTIONS = ["All","Today","Delayed"];

export function productionFiltersFromParams(params) {
  const value = (key, options) => options.includes(params?.get(key)) ? params.get(key) : "All";
  return {status:value("status",PRODUCTION_STATUS_OPTIONS),priority:value("priority",PRODUCTION_PRIORITY_OPTIONS),date:value("date",PRODUCTION_DATE_OPTIONS)};
}

function isTerminalProductionOrder(order) {
  return ["delivered","cancelled","canceled"].includes(norm(order.status));
}
export function isDelayedProductionOrder(order,today=indiaDate()) {
  return !!order.delivery_date && order.delivery_date<today && !isTerminalProductionOrder(order);
}
export function filterProductionOrders(orders,filters,today=indiaDate()) {
  const q=norm(filters.search),status=filters.status||"All",priority=filters.priority||"All",date=filters.date||"All";
  return orders.filter(order=>{
    const searchOK=!q||[order.order_no,order.customer_name,order.customer_mobile].some(v=>norm(v).includes(q));
    const statusOK=status==="All"||(status==="Pending"?!isTerminalProductionOrder(order):
      status==="Cancelled"?["cancelled","canceled"].includes(norm(order.status)):norm(order.status)===norm(status));
    const priorityOK=priority==="All"||(priority==="Urgent + Super Urgent"?["urgent","super urgent"].includes(norm(order.priority)):norm(order.priority)===norm(priority));
    const dateOK=date==="All"||(date==="Today"?order.delivery_date===today:date==="Delayed"?isDelayedProductionOrder(order,today):true);
    return searchOK&&statusOK&&priorityOK&&dateOK;
  });
}
