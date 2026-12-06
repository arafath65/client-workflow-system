import { authorizeBusinessPage } from "@/lib/business-access";
import Link from "next/link";
import Navigation from "@/app/components/Navigation";
import AccessManager from "./AccessManager";

export default async function RolesPage() {
  await authorizeBusinessPage("/settings/roles");
  return (
    <main className="min-h-screen bg-[#f6f6f4] text-[#171717]">
      <Navigation currentPage="settings" />
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link href="/settings" className="text-sm font-semibold hover:underline">← Settings</Link>
        <div className="workspace-hero"><div className="workspace-hero-copy">
          <p className="uppercase">Administration</p>
          <h1 className="mt-4 text-3xl font-semibold">Roles &amp; Permissions</h1>
        <p className="mt-2 text-sm text-black/60">Name your roles, choose what they can do, and assign them to users.</p>
        </div></div>
        <AccessManager />
      </section>
    </main>
  );
}
