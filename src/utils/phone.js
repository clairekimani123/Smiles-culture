// 0712345678, 712345678, +254712345678 -> 254712345678 (or null if invalid)
export function normalizeKenyanPhone(raw) {
  const digits = String(raw).replace(/\D/g, '');
  let msisdn = digits;
  if (digits.startsWith('0')) msisdn = `254${digits.slice(1)}`;
  else if (/^[71]\d{8}$/.test(digits)) msisdn = `254${digits}`;
  return /^254[71]\d{8}$/.test(msisdn) ? msisdn : null;
}