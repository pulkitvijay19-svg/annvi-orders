import {redirect} from "next/navigation";

// Keep the existing detailed Manufacturing Dashboard as the default content.
// The factory layout mounts the persistent navigation around that page.
export default function FactoryPage() {
  redirect("/factory/manufacturing-dashboard");
}
