import { redirect } from "next/navigation";

export default async function TreePlanningPage({ searchParams }) {
  const p = await searchParams;
  const tree = typeof p?.tree === "string" ? p.tree : "";
  redirect("/factory/tree-planning-v2" + (tree ? "?tree=" + encodeURIComponent(tree) : ""));
}
