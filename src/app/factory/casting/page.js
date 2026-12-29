import { redirect } from "next/navigation";

export default async function CastingPage({ searchParams }) {
  const p = await searchParams;
  const tree = typeof p?.tree === "string" ? p.tree : "";
  redirect("/factory/casting-v2" + (tree ? "?tree=" + encodeURIComponent(tree) : ""));
}
