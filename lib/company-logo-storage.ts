import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { isAbsolute, join } from "node:path";

const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

function companyLogoPath(version: string) {
  if (!/^[a-f0-9]{64}$/.test(version)) throw new Error("Invalid logo identifier.");
  const folder = process.env.WORKFLOW_UPLOAD_DIR?.trim();
  if (!folder) return null;
  if (!isAbsolute(folder)) throw new Error("The workflow upload directory must be absolute.");
  const directory = join(folder, "company-logos");
  return { directory, path: join(directory, version + ".png") };
}

export async function storeCompanyLogo(bytes: Uint8Array) {
  const logoVersion = hash(bytes);
  const target = companyLogoPath(logoVersion);
  if (!target) return { logo: bytes, logoVersion };
  await mkdir(target.directory, { recursive: true });
  const temp = join(target.directory, ".upload-" + randomUUID());
  try {
    await writeFile(temp, bytes, { flag: "wx", mode: 0o640 });
    await rename(temp, target.path);
  } finally {
    await unlink(temp).catch(() => undefined);
  }
  return { logo: null, logoVersion };
}

export async function readCompanyLogo(logoVersion: string | null, legacyLogo: Uint8Array | null) {
  if (legacyLogo) return legacyLogo;
  if (!logoVersion) return null;
  const target = companyLogoPath(logoVersion);
  if (!target) throw new Error("The workflow upload directory is not configured.");
  const bytes = await readFile(target.path);
  if (hash(bytes) !== logoVersion) throw new Error("Company logo integrity check failed.");
  return new Uint8Array(bytes);
}
