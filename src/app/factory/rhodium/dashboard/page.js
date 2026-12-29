import { redirect } from "next/navigation";

export default async function RhodiumDashboardPage({ searchParams }) {
  const p = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["batch","sample"]) {
    if (typeof p?.[key] === "string") q.set(key,p[key]);
  }
  redirect("/factory/rhodium-v2/dashboard"+(q.size?"?"+q.toString():""));
}
