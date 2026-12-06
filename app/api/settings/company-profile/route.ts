import { readCompanyLogo, storeCompanyLogo } from "@/lib/company-logo-storage";
import { NextResponse } from "next/server";
import sharp from "sharp";
import { getBusinessActor } from "@/lib/business-access";
import { COMPANY_PROFILE_ID } from "@/lib/company-profile";
import { prisma } from "@/lib/prisma";
import { readSessionCookie } from "@/lib/request-session";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const oneMiB = 1024 * 1024;

function reply(status: number, message: string) {
  return NextResponse.json({ success: status === 200, message }, { status, headers });
}

export async function GET() {
  try {
    if (!await getBusinessActor()) return reply(401, "Sign in to continue.");
    const profile = await prisma.companyProfile.findUnique({
      where: { id: COMPANY_PROFILE_ID }, select: { logo: true, logoVersion: true },
    });
    const logo = profile ? await readCompanyLogo(profile.logoVersion, profile.logo) : null;
    if (!logo) return new Response(null, { status: 404, headers });
    return new Response(new Uint8Array(logo), {
      headers: { ...headers, "Content-Type": "image/png", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return reply(503, "Unable to load the company logo.");
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getBusinessActor();
    if (!actor) return reply(401, "Sign in to continue.");
    if (!actor.isOwner) return reply(403, "Only the owner can edit the company profile.");
    const userId = Number((await readSessionCookie())?.value);
    if (!Number.isSafeInteger(userId) || userId <= 0) return reply(401, "Sign in to continue.");

    if (Number(request.headers.get("content-length")) > 2 * oneMiB) return reply(413, "Choose an image under 1 MB.");
    const form = await request.formData().catch(() => null);
    if (!form) return reply(400, "Check the form and try again.");

    const field = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" ? value.trim() : "";
    };
    const name = field("name");
    const address = field("address");
    const phone = field("phone");
    const whatsapp = field("whatsapp");
    const email = field("email");
    let website = field("website");
    if (!name || name.length > 120 || address.length > 600 || phone.length > 40 ||
        whatsapp.length > 40 || email.length > 254 || website.length > 500) {
      return reply(400, "Enter a company name and check the field lengths.");
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, "Enter a valid email address.");
    if (website) {
      try {
        const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(website) ? website : "https://" + website);
        if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".") ||
            url.username || url.password || url.href.length > 500) throw new Error();
        website = url.href;
      } catch {
        return reply(400, "Enter a valid website, for example example.com.");
      }
    }

    const file = form.get("logo");
    let logoUpdate: { logo: Uint8Array<ArrayBuffer> | null; logoVersion: string | null } | undefined;
    if (file instanceof File && file.size > 0) {
      if (file.size > oneMiB) return reply(413, "Choose an image under 1 MB.");
      try {
        const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000, failOn: "error" });
        const metadata = await input.metadata();
        if (!metadata.format || !["png", "jpeg", "webp"].includes(metadata.format)) {
          return reply(400, "Choose a PNG, JPG or WebP image.");
        }
        const logo = await input.rotate().resize(400, 400, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
        const savedLogo = await storeCompanyLogo(new Uint8Array(logo));
        logoUpdate = { logo: savedLogo.logo ? new Uint8Array(savedLogo.logo) : null, logoVersion: savedLogo.logoVersion };
      } catch {
        return reply(400, "Choose a valid PNG, JPG or WebP image.");
      }
    } else if (field("removeLogo") === "yes") {
      logoUpdate = { logo: null, logoVersion: null };
    }

    const data = {
      name, address: address || null, phone: phone || null, whatsapp: whatsapp || null,
      email: email || null, website: website || null, ...logoUpdate,
    };
    await prisma.$transaction(async tx => {
      await tx.companyProfile.upsert({
        where: { id: COMPANY_PROFILE_ID },
        create: { id: COMPANY_PROFILE_ID, ...data },
        update: data,
      });
      await tx.auditLog.create({ data: {
        userId, module: "Settings", action: "UPDATE", entity: "CompanyProfile", entityId: COMPANY_PROFILE_ID,
        description: "Updated the company profile.",
      } });
    });
    return reply(200, "Company profile saved.");
  } catch {
    return reply(500, "Company profile could not be saved. Please try again.");
  }
}
