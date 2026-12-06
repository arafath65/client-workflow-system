export const PAYMENT_SUMMARY_LIMIT = 100;

export function parsePaymentSummaryIds(input: string) {
  if (!input || input.length > PAYMENT_SUMMARY_LIMIT * 11) return null;
  const raw = input.split(",");
  if (raw.length > PAYMENT_SUMMARY_LIMIT) return null;
  const ids = raw.map(x => /^[1-9][0-9]{0,9}$/.test(x) ? Number(x) : NaN);
  return ids.some(id => !Number.isSafeInteger(id) || id > 2147483647) || new Set(ids).size !== ids.length ? null : ids;
}

export function canPrintPayment(status: string) {
  return status === "CLEARED" || status === "REFUNDED";
}

export function toPaymentSummaryRow<T extends { amount: unknown; status: string; refunds: { amount: unknown }[] }>(payment: T) {
  const cents = (value: unknown) => Math.round(Number(value) * 100);
  const received = cents(payment.amount);
  const refunded = payment.status === "REFUNDED" && !payment.refunds.length
    ? received : payment.refunds.reduce((total, refund) => total + cents(refund.amount), 0);
  return { ...payment, received, refunded, net: Math.max(received - refunded, 0) };
}
