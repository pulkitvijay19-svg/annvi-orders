import { redirect } from "next/navigation";

export default async function MagnetPage({ searchParams }) {
  const p = await searchParams;
  const q = new URLSearchParams();
  for (const key of ["batch", "mode", "sample"]) {
    if (typeof p?.[key] === "string") q.set(key, p[key]);
  }
  redirect("/factory/magnet-v2/dashboard" + (q.size ? "?" + q.toString() : ""));
}
