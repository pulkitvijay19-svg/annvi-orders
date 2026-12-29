"use client";

import { createElement as h, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "../../../lib/supabaseClient";
import { useRequireAuth } from "../../../lib/useRequireAuth";
import { useLanguage } from "../../../context/LanguageContext";
import "./addOrder.css";

const CATEGORIES = [
  "Ladies Ring", "Gents Ring", "Earrings", "Baby Tops", "Pendant",
  "Pendant Set", "Tanmaniya", "Har Set", "Bali", "Bangles", "Bracelet",
  "Kada", "Mangalsutra", "Nosepin", "Others",
];
const KT_OPTIONS = ["9KT", "14KT", "18KT", "20KT", "22KT", "24KT"];
const PRIORITIES = ["Normal", "Urgent", "Super Urgent"];

function blankItem(id) {
  return { id, category: "Ladies Ring", sample_search: "", selected_samples: [],
    quantity: "", gold_kt: "18KT", approx_weight: "", size: "", remarks: "" };
}

function withSamples(item, selected_samples, clearSearch = false) {
  const weight = selected_samples.reduce((sum, s) => sum + Number(s.weight_18kt || 0), 0);
  return { ...item, selected_samples, sample_search: clearSearch ? "" : item.sample_search,
    quantity: selected_samples.length || "", approx_weight: weight ? weight.toFixed(3) : "" };
}
function changeItem(item, field, value) {
  if (field === "category") return { ...item, category: value, sample_search: "",
    selected_samples: [], approx_weight: "", quantity: item.selected_samples.length ? "" : item.quantity };
  return { ...item, [field]: value };
}
function pickSample(item, sample) {
  if (sample.category !== item.category || item.selected_samples.some(s => s.unique_id === sample.unique_id)) return item;
  return withSamples(item, [...item.selected_samples, sample], true);
}
function sampleSuggestions(item, samples) {
  const q = item.sample_search.trim().toLowerCase();
  if (!q) return [];
  return samples.filter(s => s.category === item.category &&
    !item.selected_samples.some(picked => picked.unique_id === s.unique_id) &&
    (String(s.unique_id || "").toLowerCase().includes(q) ||
     String(s.search_code || "").toLowerCase().includes(q))).slice(0, 10);
}
function partySuggestions(name, parties) {
  const q = name.trim().toLowerCase();
  return parties.filter(p => `${p.party_name || ""} ${p.mobile || ""}`.toLowerCase().includes(q)).slice(0, 8);
}
function itemPieces(item) {
  if (item.selected_samples.length) return item.selected_samples.length;
  const n = Number(item.quantity);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}
function totalPieces(items) {
  return items.reduce((sum, item) => sum + itemPieces(item), 0);
}
function totalCategories(items) {
  return items.filter(item => itemPieces(item) > 0).length;
}
function validateItems(items) {
  if (!items.length) throw new Error("Add at least one category.");
  for (const [index, item] of items.entries()) {
    if (!CATEGORIES.includes(item.category) || !KT_OPTIONS.includes(item.gold_kt))
      throw new Error("Invalid category or karat in group " + (index + 1) + ".");
    if (item.selected_samples.length) {
      if (item.sample_search.trim()) throw new Error("Select or clear the remaining sample search in category group " + (index + 1) + ".");
    } else {
      const qty = Number(item.quantity);
      if (!Number.isSafeInteger(qty) || qty < 1)
        throw new Error("Enter a whole, positive piece count in category group " + (index + 1) + ".");
      if (item.approx_weight !== "" && (!Number.isFinite(Number(item.approx_weight)) || Number(item.approx_weight) < 0))
        throw new Error("Invalid approximate weight in category group " + (index + 1) + ".");
    }
  }
}
// Preserve the original order_items payload and weight basis exactly:
// one row / piece per selected catalogue sample; manual items retain their entered quantity and weight.
function buildItemRows(orderId, items) {
  validateItems(items);
  return items.flatMap(item => item.selected_samples.length
    ? item.selected_samples.map(sample => ({
        order_id: orderId, category: item.category, sample_unique_id: sample.unique_id,
        die_no: sample.die_no || null, quantity: 1, gold_kt: item.gold_kt,
        approx_weight: sample.weight_18kt ? Number(sample.weight_18kt) : null,
        size: item.size || "", remarks: item.remarks || "",
      }))
    : [{
        order_id: orderId, category: item.category, sample_unique_id: item.sample_search || null,
        die_no: null, quantity: Number(item.quantity), gold_kt: item.gold_kt,
        approx_weight: item.approx_weight ? Number(item.approx_weight) : null,
        size: item.size || "", remarks: item.remarks || "",
      }]);
}
function generateOrderNo() {
  const now = new Date();
  return `ORD-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getTime()).slice(-5)}`;
}

// Read active masters using the existing tables, including entries beyond Supabase's row cap.
async function readMaster(table, orderBy) {
  const rows = [];
  let expected = null;
  for (let page = 0; page < 250; page++) {
    const result = await supabase.from(table).select("*", { count: "exact" })
      .eq("is_active", true).order(orderBy, { ascending: true }).order("id", { ascending: true })
      .range(rows.length, rows.length + 199);
    if (result.error) throw result.error;
    if (!Array.isArray(result.data) || result.data.length > 200) throw new Error("Master data response unavailable.");
    if (Number.isInteger(result.count) && result.count >= 0) {
      if (expected !== null && expected !== result.count) throw new Error("Master data changed during loading. Refresh and try again.");
      expected = result.count;
    }
    rows.push(...result.data);
    if (expected !== null) {
      if (rows.length === expected) return rows;
      if (rows.length > expected || !result.data.length) throw new Error("Master data read incomplete.");
    } else if (result.data.length < 200) return rows;
  }
  throw new Error("Master data read limit reached.");
}

async function savePartyIfNeeded(parties, customerName, customerMobile, selectedPartyId) {
  const name = customerName.trim();
  const mobile = customerMobile.trim();
  if (!name) return null;
  const existing = parties.find(p => (p.party_name || "").toLowerCase() === name.toLowerCase() && String(p.mobile || "") === mobile);
  if (existing) return existing.id;
  if (selectedPartyId) {
    const { error } = await supabase.from("parties").update({
      party_name: name, mobile, updated_at: new Date().toISOString(),
    }).eq("id", selectedPartyId);
    if (error) throw error;
    return selectedPartyId;
  }
  const { data, error } = await supabase.from("parties").insert([
    { party_name: name, mobile, is_active: true },
  ]).select().single();
  if (error) throw error;
  return data?.id || null;
}

function Field({ label, id, wide, children, extra = "" }) {
  return h("div", { className: "ao-field " + (wide ? "ao-wide " : "") + extra },
    h("label", { htmlFor: id, className: "ao-label" }, label), children);
}
function TextInput({ id, value, onChange, ...rest }) {
  return h("input", { id, value, onChange: e => onChange(e.target.value), ...rest });
}
function SelectInput({ id, value, onChange, options }) {
  return h("select", { id, value, onChange: e => onChange(e.target.value) },
    ...options.map(option => h("option", { key: option, value: option }, option)));
}
function SearchField({ id, label, value, onChange, onSelect, choices, placeholder, describe, required, extra = "" }) {
  const [open, setOpen] = useState(false);
  const input = useRef(null);
  const box = useRef(null);
  const shown = open && choices.length > 0;
  return h("div", { className: "ao-field ao-search " + extra, ref: box,
    onBlur: e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); },
    onKeyDown: e => {
      if (e.key === "Escape" && open) { e.preventDefault(); input.current?.focus(); setOpen(false); }
      else if (e.key === "ArrowDown" && shown && e.target === input.current) {
        e.preventDefault(); box.current?.querySelector(".ao-suggestions button")?.focus();
      } else if (e.key === "Enter" && shown && e.target === input.current) {
        e.preventDefault(); box.current?.querySelector(".ao-suggestions button")?.focus();
      }
    }},
    h("label", { htmlFor: id, className: "ao-label" }, label),
    h("input", { ref: input, id, value, placeholder, required, autoComplete: "off",
      "aria-expanded": shown, "aria-controls": shown ? id + "-suggestions" : undefined,
      onFocus: () => setOpen(true), onChange: e => { onChange(e.target.value); setOpen(true); } }),
    shown ? h("div", { id: id + "-suggestions", className: "ao-suggestions", role: "group", "aria-label": "Matching entries" },
      ...choices.map(choice => {
        const content = describe(choice);
        return h("button", { type: "button", key: choice.id || choice.unique_id,
          onMouseDown: e => e.preventDefault(), onClick: () => {
            onSelect(choice); input.current?.focus(); setOpen(false);
          } }, h("strong", null, content[0]), content[1] ? h("span", null, content[1]) : null);
      })) : null);
}

function CategoryGroup({ item, index, count, samples, change, choose, removeSample, remove, t }) {
  const prefix = "ao-item-" + item.id + "-";
  const selected = item.selected_samples.length > 0;
  return h("div", { className: "ao-group" },
    h("div", { className: "ao-grouphead" },
      h("h3", null, "Category group " + (index + 1)),
      count > 1 ? h("button", { type: "button", className: "ao-remove", onClick: remove }, t("remove")) : null),
    h("div", { className: "ao-item-grid" },
      h(Field, { label: "Category", id: prefix + "category" },
        h(SelectInput, { id: prefix + "category", value: item.category, options: CATEGORIES, onChange: v => change("category", v) })),
      h(SearchField, { id: prefix + "sample", label: "Sample ID / Last 3 digits",
        value: item.sample_search, onChange: v => change("sample_search", v), onSelect: choose,
        choices: sampleSuggestions(item, samples), placeholder: "Search or enter Sample ID",
        describe: s => [s.unique_id, `18KT: ${s.weight_18kt ?? "-"} g · Die: ${s.die_no || "-"}`] }),
      h(Field, { label: t("quantity"), id: prefix + "quantity" },
        h(TextInput, { id: prefix + "quantity", value: item.quantity, type: "number", min: 1, step: 1, required: true,
          placeholder: "Enter quantity", disabled: selected, onChange: v => change("quantity", v) })),
      h(Field, { label: "Karat", id: prefix + "karat" },
        h(SelectInput, { id: prefix + "karat", value: item.gold_kt, options: KT_OPTIONS, onChange: v => change("gold_kt", v) })),
      h(Field, { label: selected ? "18KT catalog wt (g)" : t("approx_weight") + " (g)", id: prefix + "weight", extra: "ao-weight-field" },
        h(TextInput, { id: prefix + "weight", value: item.approx_weight, type: "number", min: 0, step: "0.001",
          placeholder: selected ? "—" : "0.000", disabled: selected, onChange: v => change("approx_weight", v) }))),
    selected ? h("div", { className: "ao-chips" }, ...item.selected_samples.map(s =>
      h("div", { className: "ao-chip", key: s.unique_id },
        h("strong", null, s.unique_id),
        h("span", null, "Die: " + (s.die_no || "-") + " · " + (s.weight_18kt ?? "—") + " g"),
        h("button", { type: "button", onClick: () => removeSample(s.unique_id), "aria-label": "Remove sample " + s.unique_id }, "×")))) : null,
    selected && item.sample_search.trim() ? h("p", { className: "ao-hint" }, "Select a matching sample or clear the search before saving.") : null,
    h("div", { className: "ao-item-bottom" },
      h(Field, { label: t("size"), id: prefix + "size" },
        h(TextInput, { id: prefix + "size", value: item.size, onChange: v => change("size", v), placeholder: t("size") })),
      h(Field, { label: t("item_remarks"), id: prefix + "remarks" },
        h(TextInput, { id: prefix + "remarks", value: item.remarks, onChange: v => change("remarks", v), placeholder: "Optional instructions" }))));
}

export default function AddOrderPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useRequireAuth();
  const { t } = useLanguage();
  const [customerName, setCustomerName] = useState("");
  const [customerMobile, setCustomerMobile] = useState("");
  const [selectedPartyId, setSelectedPartyId] = useState(null);
  const [deliveryDate, setDeliveryDate] = useState("");
  const [priority, setPriority] = useState("Normal");
  const [remarks, setRemarks] = useState("");
  const [images, setImages] = useState([]);
  const [items, setItems] = useState(() => [blankItem(1)]);
  const nextId = useRef(2), fileInput = useRef(null), submitLock = useRef(false);
  const [masters, setMasters] = useState({ owner: null, parties: [], samples: [], loading: true, error: "" });
  const [refresh, setRefresh] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [existingOrder, setExistingOrder] = useState(null);
  const userId = user?.id || null;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setMasters({ owner: userId, parties: [], samples: [], loading: true, error: "" });
    Promise.all([readMaster("parties", "party_name"), readMaster("sample_items", "unique_id")])
      .then(([parties, samples]) => {
        if (!cancelled) setMasters({ owner: userId, parties, samples, loading: false, error: "" });
      })
      .catch(error => {
        if (!cancelled) setMasters({ owner: userId, parties: [], samples: [], loading: false,
          error: error?.message || "Unable to load parties and samples." });
      });
    return () => { cancelled = true; };
  }, [userId, refresh]);
  const ready = masters.owner === userId && !masters.loading && !masters.error && !!userId;
  const locked = saving || !!existingOrder;
  const update = (id, fn) => setItems(prev => prev.map(item => item.id === id ? fn(item) : item));
  const addItem = () => { const id = nextId.current++; setItems(prev => [...prev, blankItem(id)]); };
  const removeItem = id => setItems(prev => prev.length > 1 ? prev.filter(item => item.id !== id) : prev);
  function selectParty(party) {
    setSelectedPartyId(party.id);
    setCustomerName(party.party_name || "");
    setCustomerMobile(party.mobile || "");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitLock.current || locked || !ready || !user?.id) return;
    setSaveError("");
    try {
      if (!customerName.trim()) throw new Error("Customer name required.");
      if (!PRIORITIES.includes(priority)) throw new Error("Invalid priority.");
      validateItems(items);
    } catch (error) { setSaveError(error.message); return; }
    submitLock.current = true;
    setSaving(true);
    let created = null;
    let orderAttempted = false;
    let orderNo = "";
    try {
      const partyId = await savePartyIfNeeded(masters.parties, customerName, customerMobile, selectedPartyId);
      if (!partyId) throw new Error("Party save failed: no party ID returned.");
      orderNo = generateOrderNo();
      orderAttempted = true;
      const { data: orderData, error: orderError } = await supabase.from("orders").insert([{
        order_no: orderNo, party_id: partyId, customer_name: customerName.trim(),
        customer_mobile: customerMobile.trim(), delivery_date: deliveryDate || null,
        priority, status: "New", remarks: remarks.trim(), created_by: user.id,
        created_by_email: user.email, created_by_name: user.email?.split("@")[0] || "",
      }]).select().single();
      if (orderError) throw orderError;
      if (!orderData?.id) throw new Error("Order ID not returned.");
      created = { id: orderData.id, no: orderNo };
      const { error: itemError } = await supabase.from("order_items").insert(buildItemRows(orderData.id, items));
      if (itemError) throw itemError;
      if (images.length) {
        const imageRows = [];
        for (const file of images) {
          const fileExt = file.name.split(".").pop();
          const fileName = `${orderData.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
          const { error: uploadError } = await supabase.storage.from("order-images").upload(fileName, file);
          if (uploadError) throw uploadError;
          const { data: publicData } = supabase.storage.from("order-images").getPublicUrl(fileName);
          imageRows.push({ order_id: orderData.id, image_url: publicData.publicUrl, image_type: "design" });
        }
        const { error: imageError } = await supabase.from("order_images").insert(imageRows);
        if (imageError) throw imageError;
      }
      setExistingOrder(created);
      alert(`Production Order Created: ${orderNo}`);
      router.push(`/orders/success?id=${orderData.id}`);
    } catch (error) {
      console.error("Order save error:", error);
      const reason = error?.message || "Order save failed.";
      if (created || orderAttempted) {
        // The existing API uses several separate writes. Do not blindly repost if
        // a header has been written or the server's result is uncertain.
        setExistingOrder(created || { id: null, no: orderNo });
        setSaveError(`${reason} Check View Production Orders for ${orderNo} before creating another order. Some data may already be saved.`);
      } else {
        setSaveError(reason);
        // A newly created party can exist even if another step failed;
        // refresh masters before a retry rather than using stale suggestions.
        setRefresh(n => n + 1);
      }
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  }

  if (authLoading || !user) return h("main", { className: "ao-page" }, h("p", { role: "status" }, "Checking login…"));
  return h("main", { className: "ao-page" },
    h("div", { className: "ao-heading" }, h("h1", null, "Add Production Order"), h("p", {className:"ao-heading-note"}, "Enter only the pieces being released to Tree Planning.")),
    h("form", { onSubmit: handleSubmit, "aria-busy": saving },
      !ready ? h("div", { className: "ao-notice " + (masters.error ? "ao-error" : ""), role: "status" },
        masters.error ? h("span", null, masters.error) : h("span", null, "Loading customer and sample catalogue…"),
        masters.error ? h("button", { type: "button", onClick: () => setRefresh(n => n + 1), className: "ao-button" }, "Retry") : null) : null,
      h("fieldset", { disabled: locked || !ready, className: "ao-fieldset" },
        h("section", { className: "ao-panel" },
          h("div", { className: "ao-panelhead" }, h("h2", null, t("customer_details"))),
          h("div", { className: "ao-customer-grid" },
            h(SearchField, { id: "ao-customer", label: t("customer_name") + " *", value: customerName,
              required: true, placeholder: "Search or add party", choices: partySuggestions(customerName, masters.parties),
              onChange: v => { setCustomerName(v); setSelectedPartyId(null); }, onSelect: selectParty,
              describe: p => [p.party_name, p.mobile || ""] }),
            h(Field, { label: t("mobile_number"), id: "ao-mobile" },
              h(TextInput, { id: "ao-mobile", value: customerMobile, onChange: setCustomerMobile, type: "tel", placeholder: t("mobile_number") })),
            h(Field, { label: t("delivery_date"), id: "ao-delivery" },
              h(TextInput, { id: "ao-delivery", value: deliveryDate, onChange: setDeliveryDate, type: "date" })),
            h(Field, { label: "Priority", id: "ao-priority" },
              h(SelectInput, { id: "ao-priority", value: priority, onChange: setPriority, options: PRIORITIES })),
            h(Field, { label: "Order remarks", id: "ao-order-remarks", wide: true },
              h("textarea", { id: "ao-order-remarks", rows: 1, value: remarks,
                onChange: e => setRemarks(e.target.value), placeholder: "Special instructions (optional)" })))),
        h("section", { className: "ao-panel" },
          h("div", { className: "ao-panelhead" }, h("h2", null, t("order_items")),
            h("button", { type: "button", className: "ao-button ao-primary", onClick: addItem }, t("add_category"))),
          h("div", { className: "ao-groups" }, ...items.map((item, index) =>
            h(CategoryGroup, { key: item.id, item, index, count: items.length, samples: masters.samples, t,
              change: (field, value) => update(item.id, previous => changeItem(previous, field, value)),
              choose: sample => update(item.id, previous => pickSample(previous, sample)),
              removeSample: sampleId => update(item.id, previous => withSamples(previous, previous.selected_samples.filter(s => s.unique_id !== sampleId))),
              remove: () => removeItem(item.id) })))),
        h("div", { className: "ao-footer-grid" },
          h("section", { className: "ao-panel ao-attachments" },
            h("div", { className: "ao-panelhead" }, h("h2", null, t("design_images"))),
            h("div", { className: "ao-upload" },
              h("div", null, h("strong", null, "Attach images"), h("p", null, "Multiple images supported")),
              h("input", { ref: fileInput, id: "ao-files", type: "file", accept: "image/*", multiple: true, hidden: true,
                onChange: e => setImages(Array.from(e.target.files || [])) }),
              h("button", { type: "button", className: "ao-button", onClick: () => fileInput.current?.click() }, "Choose files")),
            h("div", { className: "ao-filelist" }, images.length ? h("div", null,
              h("div", { className: "ao-filebar" }, h("span", null, images.length + " image(s) selected"),
                h("button", { type: "button", className: "ao-remove", onClick: () => { setImages([]); if (fileInput.current) fileInput.current.value = ""; } }, "Clear")),
              h("ul", null, ...images.map((file, index) => h("li", { key: file.name + "-" + index }, file.name))))
              : "No images selected")),
          h("section", { className: "ao-panel ao-summary" },
            h("div", { className: "ao-panelhead" }, h("h2", null, "Production order summary")),
            h("div", { className: "ao-stats" }, ...[
              ["Categories", totalCategories(items)], ["Total pieces", totalPieces(items)], ["Images", images.length],
            ].map(([label, value]) => h("div", { className: "ao-stat", key: label },
              h("span", null, label), h("strong", null, value)))),
            h("button", { className: "ao-button ao-primary ao-save", type: "submit", disabled: saving || !ready || !!existingOrder || totalPieces(items) === 0 },
              saving ? "Saving production order…" : existingOrder && !saveError ? "Production order saved" : "Save Production Order")))),
      saveError ? h("div", { className: "ao-notice ao-error", role: "alert" }, h("span", null, saveError),
        existingOrder ? h(Link, { className: "ao-button", href: "/orders" }, "View Production Orders") : null) : null,
      existingOrder && !saveError ? h("div", { className: "ao-notice", role: "status" },
        h("span", null, "Production order created: " + existingOrder.no),
        h(Link, { className: "ao-button", href: "/orders/success?id=" + existingOrder.id }, "View order")) : null));
}
