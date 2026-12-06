import Link from "next/link";
import { getBusinessActor } from "@/lib/business-access";
import { allowsRoute } from "@/lib/access-routes";
import styles from "@/app/follow-ups/follow-up.module.css";

export default async function CustomerTabs({ current }: { current: "list" | "follow-ups" }) {
  const actor = await getBusinessActor();
  if (!actor) return null;
  const options = [
    { key: "list", label: "All Customers", href: "/clients" },
    { key: "follow-ups", label: "Follow-ups", href: "/follow-ups" },
  ].filter((item) => allowsRoute(actor, item.href, "GET"));
  return <nav aria-label="Customers" className={styles.chips + " mb-4"}>
    {options.map((item) => <Link className={styles.chip} key={item.key} href={item.href}
      aria-current={current === item.key ? "true" : undefined}>{item.label}</Link>)}
  </nav>;
}
