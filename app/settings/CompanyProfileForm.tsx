"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { readCompanyProfile } from "@/lib/company-profile";

type Profile = Awaited<ReturnType<typeof readCompanyProfile>>;
const inputClass = "mt-1 block w-full rounded-xl border border-black/15 bg-white px-3 py-2 text-sm text-black focus-visible:outline-2 focus-visible:outline-emerald-700";

export default function CompanyProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ error: boolean; text: string } | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const element = event.currentTarget;
    const data = new FormData(element);
    setSaving(true);
    setStatus(null);
    try {
      const response = await fetch("/api/settings/company-profile", { method: "PATCH", body: data });
      const body = await response.json();
      if (!response.ok) {
        setStatus({ error: true, text: body.message || "Company profile could not be saved." });
        return;
      }
      const fileInput = element.elements.namedItem("logo");
      if (fileInput instanceof HTMLInputElement) fileInput.value = "";
      const removeInput = element.elements.namedItem("removeLogo");
      if (removeInput instanceof HTMLInputElement) removeInput.checked = false;
      setStatus({ error: false, text: "Company profile saved." });
      router.refresh();
    } catch {
      setStatus({ error: true, text: "Company profile could not be saved. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="company-profile" className="mb-6 rounded-2xl border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="company-profile-title">
      <h2 id="company-profile-title" className="text-lg font-semibold">Company Profile</h2>
      <p className="mt-1 text-sm text-black/60">Update your workspace branding and company contact details.</p>
      <form onSubmit={save} className="mt-5 space-y-4">
        <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Company name
            <input className={inputClass} name="name" required maxLength={120} defaultValue={profile?.name ?? "A&I Global"} />
          </label>
          <label className="text-sm font-medium">Website
            <input className={inputClass} name="website" maxLength={500} defaultValue={profile?.website ?? ""} placeholder="example.com" inputMode="url" />
          </label>
          <label className="text-sm font-medium">Phone
            <input className={inputClass} name="phone" type="tel" maxLength={40} defaultValue={profile?.phone ?? ""} />
          </label>
          <label className="text-sm font-medium">WhatsApp
            <input className={inputClass} name="whatsapp" type="tel" maxLength={40} defaultValue={profile?.whatsapp ?? ""} />
          </label>
          <label className="text-sm font-medium sm:col-span-2">Email
            <input className={inputClass} name="email" type="email" maxLength={254} defaultValue={profile?.email ?? ""} />
          </label>
          <label className="text-sm font-medium sm:col-span-2">Address
            <textarea className={inputClass} name="address" rows={2} maxLength={600} defaultValue={profile?.address ?? ""} />
          </label>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            {profile?.logoVersion && <Image unoptimized src={"/api/settings/company-profile?v=" + profile.logoVersion} alt="Current company logo" width={64} height={64} className="h-16 w-16 rounded-xl border border-black/10 object-contain p-1" />}
            <div className="min-w-0 max-w-full">
              <label className="text-sm font-medium">Company logo
                <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="mt-1 block w-full text-sm" />
              </label>
              <p className="mt-1 text-xs text-black/60">PNG, JPG or WebP, up to 1 MB. Leave blank to keep the current logo.</p>
              {profile?.logoVersion && <label className="mt-2 flex items-center gap-2 text-sm"><input name="removeLogo" type="checkbox" value="yes" /> Remove current logo</label>}
            </div>
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="rounded-xl bg-[#ffc24e] px-4 py-2.5 text-sm font-semibold text-black disabled:opacity-60">
            {saving ? "Saving..." : "Save Company Profile"}
          </button>
          {status && <p role={status.error ? "alert" : "status"} className={status.error ? "text-sm text-red-700" : "text-sm text-green-800"}>{status.text}</p>}
        </div>
      </form>
    </section>
  );
}
