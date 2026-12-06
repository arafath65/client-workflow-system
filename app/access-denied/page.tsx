import Navigation from "@/app/components/Navigation";
import LogoutButton from "@/app/dashboard/LogoutButton";

export default async function AccessDeniedPage() {
  return (
    <main className="min-h-screen bg-[#f6f6f4] text-[#171717]">
      <Navigation currentPage="access-denied" />
      <section className="mx-auto max-w-3xl px-6 py-12">
        <div className="workspace-hero"><div className="workspace-hero-copy">
          <p className="uppercase">Workspace</p>
          <h1 className="text-2xl font-semibold">You don&rsquo;t have access to that page</h1>
        <p className="my-4 text-sm text-black/60">Choose a section above, or ask a manager to check your role if a section you need is missing.</p>
        </div></div>
        <LogoutButton />
      </section>
    </main>
  );
}
