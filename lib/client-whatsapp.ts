export function clientWhatsappUrl(value: string | null | undefined) {
  const raw = value?.trim();
  if (!raw || !/^\+?[\d\s().-]+$/.test(raw)) return null;
  let digits = raw.replace(/\D/g, "");
  const explicitInternational = raw.startsWith("+") || digits.startsWith("00");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (!explicitInternational && /^0[1-9]\d{8}$/.test(digits)) digits = "94" + digits.slice(1);
  else if (!explicitInternational && /^7\d{8}$/.test(digits)) digits = "94" + digits;
  if (/^940[1-9]\d{8}$/.test(digits)) digits = "94" + digits.slice(3);
  if (digits.startsWith("94") && !/^94[1-9]\d{8}$/.test(digits)) return null;
  if (!/^[1-9]\d{7,14}$/.test(digits) || (!explicitInternational && digits.length < 11)) return null;
  return "https://wa.me/" + digits;
}
