import { redirect } from "next/navigation";

export default async function FinalQCDashboardPage({ searchParams }) {
  const p = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["batch","sample"]) {
    if (typeof p?.[key] === "string") q.set(key,p[key]);
  }
  redirect("/factory/final-qc-v2/dashboard"+(q.size?"?"+q.toString():""));
}
