// Navigation only. All routes keep their existing pages and posting RPCs.
export const FACTORY_GROUPS = [
  { label: "Overview", items: [
    { id: "dashboard", label: "Dashboard", icon: "▦", url: "/factory/manufacturing-dashboard", paths: ["/factory/manufacturing-dashboard"], sample: false },
    { id: "inventory", label: "Inventory", icon: "📦", url: "/factory/inventory-v2", paths: ["/factory/inventory-v2", "/factory/inventory"], sample: false }
  ] },
  { label: "Customer orders", items: [
    { id: "addCustomerOrder", label: "Add Customer Order", icon: "+", url: "/customer-orders/add", paths: ["/customer-orders/add"], sample: false },
    { id: "customerOrders", label: "View Customer Orders", icon: "▤", url: "/customer-orders", paths: ["/customer-orders"], sample: false }
  ] },
  { label: "Production management", items: [
    { id: "addOrder", label: "Add Production Order", icon: "+", url: "/orders/add", paths: ["/orders/add"], sample: false },
    { id: "orders", label: "View Production Orders", icon: "▤", url: "/orders", paths: ["/orders"], sample: false },
    { id: "tree", label: "Tree Planning", icon: "🌳", url: "/factory/tree-planning-v2", paths: ["/factory/tree-planning-v2", "/factory/tree-planning"], queue: "orders", sample: false },
    { id: "casting", label: "Casting", icon: "🔥", url: "/factory/casting-v2", paths: ["/factory/casting-v2", "/factory/casting"], queue: "batches", sample: false },
    { id: "castingDashboard", label: "Casting Dashboard", icon: "▥", url: "/factory/casting-v2/dashboard", paths: ["/factory/casting-v2/dashboard", "/factory/casting/dashboard"], child: true, queue: "batches", sample: false },
    { id: "magnet", label: "Magnet", icon: "🧲", url: "/factory/magnet-v2/dashboard", paths: ["/factory/magnet-v2", "/factory/magnet"], queue: "batches", sample: true },
    { id: "filing", label: "Filing / Bench", icon: "🛠", url: "/factory/filing-v2/dashboard", paths: ["/factory/filing-v2", "/factory/bench"], queue: "batches", sample: true },
    { id: "prepolish", label: "Pre Polish", icon: "✦", url: "/factory/pre-polish-v2/dashboard", paths: ["/factory/pre-polish-v2", "/factory/pre-polish"], queue: "batches", sample: true },
    { id: "repair", label: "Final Repair", icon: "🔧", url: "/factory/final-repair-v2/dashboard", paths: ["/factory/final-repair-v2", "/factory/final-repair"], queue: "batches", sample: true },
    { id: "stone", label: "Stone Setting", icon: "◇", url: "/factory/stone-setting-v2/dashboard", paths: ["/factory/stone-setting-v2", "/factory/stone-setting"], queue: "batches", sample: true },
    { id: "buff", label: "Buff", icon: "◎", url: "/factory/buff-v2/dashboard", paths: ["/factory/buff-v2", "/factory/buff"], queue: "batches", sample: true },
    { id: "qc", label: "Final QC", icon: "✓", url: "/factory/final-qc-v2/dashboard", paths: ["/factory/final-qc-v2", "/factory/final-qc"], queue: "batches", sample: true },
    { id: "rhodium", label: "Rhodium", icon: "♧", url: "/factory/rhodium-v2/dashboard", paths: ["/factory/rhodium-v2", "/factory/rhodium"], queue: "batches", sample: true },
    { id: "tag", label: "Tag Print", icon: "🏷", url: "/factory/tag-print-v2/dashboard", paths: ["/factory/tag-print-v2", "/factory/tag-print"], queue: "batches", sample: true },
    { id: "sale", label: "Sale", icon: "▤", url: "/factory/sale-v2/dashboard", paths: ["/factory/sale-v2", "/factory/sale"], queue: "pieces", sample: true }
  ] },
  { label: "Masters & tools", items: [
    { id: "parties", label: "Parties", icon: "♙", url: "/parties", paths: ["/parties"], sample: false },
    { id: "catalog", label: "Sample Catalog", icon: "◇", url: "/catalog/upload", paths: ["/catalog"], sample: false },
    { id: "bag", label: "Buff Bag", icon: "▰", url: "/factory/buff-bag", paths: ["/factory/buff-bag"], sample: false },
    { id: "directTag", label: "Direct Tag Print", icon: "🏷", url: "/tag-print", paths: ["/tag-print"], sample: false }
  ] }
];

export const FACTORY_ITEMS = FACTORY_GROUPS.flatMap(group => group.items);

const PATHS = FACTORY_ITEMS.flatMap(item => item.paths.map(path => ({path,item})))
  .sort((a,b) => b.path.length - a.path.length);

// Longest path first makes Casting Dashboard distinct from Casting Setup.
// A segment boundary prevents /buff from accidentally matching /buff-bag.
export function currentFactoryItem(pathname) {
  const path=String(pathname||"").replace(/\/+$/, "");
  if(path === "/factory") return FACTORY_ITEMS[0];
  return PATHS.find(({path:base})=>path===base||path.startsWith(base+"/"))?.item||null;
}

export function workspaceHref(item,sample) {
  if(sample && !item.sample) return null;
  return item.url+(sample?"?sample=1":"");
}

// Status spellings come from the installed V2 queue loaders and gateways.
// Club Magnet counts its casting-batch members, not one club as one batch.
export const BATCH_STAGE = Object.freeze({
  "Casting":"casting",
  "Casting Completed":"castingDashboard",
  "Magnet":"magnet",
  "Clubbed In Magnet":"magnet",
  "Filing":"filing",
  "Filing Reconciliation":"filing",
  "Pre Polish":"prepolish",
  "Final Repair":"repair",
  "Stone Setting":"stone",
  "Buff":"buff",
  "Final Inspection QC":"qc",
  "Rhodium / Plating":"rhodium",
  "Tag Print":"tag"
});
export const ACTIVE_BATCH_STATUSES = Object.keys(BATCH_STAGE);

export function emptyBatchCounts() {
  return Object.fromEntries(FACTORY_ITEMS.filter(i=>i.queue==="batches").map(i=>[i.id,0]));
}

export function countActiveBatches(rows) {
  if(!Array.isArray(rows)) throw Error("Batch queue data unavailable.");
  const counts=emptyBatchCounts(),seen=new Set();
  for(const row of rows) {
    if(!row?.id||typeof row.status!=="string") throw Error("Incomplete batch queue data.");
    if(seen.has(row.id)) throw Error("Batch queue changed while loading. Refresh counts.");
    seen.add(row.id);
    const key=Object.hasOwn(BATCH_STAGE,row.status)?BATCH_STAGE[row.status]:null;
    if(key) counts[key]++;
  }
  return counts;
}

export function countTreeOrders(rows) {
  if(!Array.isArray(rows)) throw Error("Tree Planning queue unavailable.");
  const orders=new Set(), seen=new Set();
  for(const row of rows) {
    const remaining=Number(row?.remaining_quantity);
    if(!row?.id||seen.has(row.id)||row.remaining_quantity===null||row.remaining_quantity===undefined||!Number.isFinite(remaining)||remaining<0)
      throw Error("Tree Planning queue changed or is incomplete.");
    seen.add(row.id);
    if(remaining>0) {
      if(!row.order_id) throw Error("Order reference missing in Tree Planning queue.");
      if(["9KT","14KT","18KT","20KT","22KT"].includes(String(row.gold_kt||"").trim().toUpperCase())) orders.add(row.order_id);
    }
  }
  return orders.size;
}

// These keys are read only. Never clear or alter existing process requests.
const PENDING_PREFIX = {
  addCustomerOrder:"annvi-customer-order-v1-pending:",
  inventory:"annvi-inventory-v2-pending:",
  tree:"annvi-tree-casting-v2-pending:",
  casting:"annvi-tree-casting-v2-pending:",
  castingDashboard:"annvi-tree-casting-v2-pending:",
  magnet:"annvi-magnet-v3-pending:",
  filing:"annvi-filing-v2-pending:",
  prepolish:"annvi-pre-polish-v2-pending:",
  repair:"annvi-final-repair-v2-pending:",
  stone:"annvi-stone-setting-v2-pending:",
  buff:"annvi-buff-v2-pending:",
  qc:"annvi-final-qc-v2-pending:",
  rhodium:"annvi-rhodium-v2-pending:",
  tag:"annvi-tag-print-v2-pending:",
  sale:"annvi-sale-v2-pending:"
};
export function currentPending(id,userId,local,session) {
  const prefix=PENDING_PREFIX[id];
  if(!prefix||!userId)return false;
  const store=id==="inventory"?session:local;
  return !!store?.getItem(prefix+userId);
}

// Legacy Dashboard visibility only. The existing supervisor password API
// and Process Control access checks remain the actual authorization.
export function canShowCorrection(user) {
  return user?.email === "pulkit.vijay19@gmail.com" || !!user?.email?.includes("pulkit");
}
