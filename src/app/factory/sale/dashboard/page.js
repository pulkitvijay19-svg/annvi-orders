import { redirect } from "next/navigation";

export default async function SaleDashboardPage({ searchParams }) {
  const p = await searchParams;
  const q = new URLSearchParams();
  if (p?.sample === "1") q.set("sample","1");
  redirect("/factory/sale-v2/dashboard"+(q.size?"?"+q.toString():""));
}
