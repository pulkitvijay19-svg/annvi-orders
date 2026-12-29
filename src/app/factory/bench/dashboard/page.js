import { redirect } from "next/navigation";

export default async function BenchDashboardPage({ searchParams }) {
  const p = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["batch","club","sample"]) {
    if (typeof p?.[key] === "string") q.set(key,p[key]);
  }
  redirect("/factory/filing-v2/dashboard"+(q.size?"?"+q.toString():""));
}
