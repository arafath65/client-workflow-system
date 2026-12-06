import { prisma } from "@/lib/prisma";

export const COMPANY_PROFILE_ID = 1;
export const DEFAULT_COMPANY_NAME = "A&I Global";

export async function readCompanyProfile() {
  return prisma.companyProfile.findUnique({
    where: { id: COMPANY_PROFILE_ID },
    select: { name: true, address: true, phone: true, whatsapp: true, email: true, website: true, logoVersion: true },
  });
}

export async function readCompanyBrand() {
  return prisma.companyProfile.findUnique({
    where: { id: COMPANY_PROFILE_ID },
    select: { name: true, logoVersion: true },
  });
}
