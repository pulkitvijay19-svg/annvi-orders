import { redirect } from "next/navigation";

export default async function BuffDashboardPage({ searchParams }) {
  const p = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["batch","sample"]) {
    if (typeof p?.[key] === "string") q.set(key,p[key]);
  }
  redirect("/factory/buff-v2/dashboard"+(q.size?"?"+q.toString():""));
}
