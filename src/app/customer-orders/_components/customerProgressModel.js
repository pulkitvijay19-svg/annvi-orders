import {lineTotals,totals,status} from "./customerOrderModel";
const fail=()=>{throw Error("Customer order progress changed or did not reconcile. Refresh and try again.")};
function whole(v){if(v===null||v===undefined||v===""||!Number.isSafeInteger(Number(v))||Number(v)<0)fail();return Number(v)}
export function progressShape(p){
 if(typeof p?.tracking_enabled!=="boolean"||!Array.isArray(p.orders)||!Array.isArray(p.lines))fail();
 return p;
}
function counts(row){
 const ordered=whole(row.ordered),pending=whole(row.pending_production),production=whole(row.in_production),ready=whole(row.ready),delivered=whole(row.delivered),released=whole(row.released);
 if(ordered<=0||pending+production+ready+delivered!==ordered||released!==ordered-pending)fail();
 return {ordered,pending,production,ready,delivered};
}
function indexed(rows,key){const m=new Map();for(const x of rows){if(!x[key]||m.has(x[key]))fail();m.set(x[key],x)}return m}
function same(a,b){return Object.keys(a).every(k=>a[k]===b[k])}
export function mergeProgressOrders(headers,p){
 progressShape(p);
 if(!p.tracking_enabled)fail();
 const m=indexed(p.orders,"customer_order_id");
 if(m.size!==headers.length||p.lines.length!==0)fail();
 return headers.map(o=>{const r=m.get(o.id);if(r?.valid!==true)fail();const t=counts(r);return {...o,totals:t,status:status(t)}});
}
export function mergeProgressDetail(header,items,p){
 progressShape(p);
 if(!p.tracking_enabled||p.orders.length!==1||p.orders[0].customer_order_id!==header.id||p.orders[0].valid!==true)fail();
 const m=indexed(p.lines,"customer_order_item_id");
 if(m.size!==items.length)fail();
 const updated=items.map(i=>{
  const r=m.get(i.id);
  if(r?.customer_order_id!==header.id||whole(r.ordered)!==whole(i.quantity)||whole(r.released)!==whole(i.released_qty))fail();
  const q=counts(r);
  const next={...i,pending_production_qty:q.pending,in_production_qty:q.production,ready_for_delivery_qty:q.ready,delivered_qty:q.delivered,completed_qty:q.ready+q.delivered};
  lineTotals(next);return next;
 });
 const t=totals(updated);
 if(!same(t,counts(p.orders[0])))fail();
 return {items:updated,totals:t,status:status(t)};
}
