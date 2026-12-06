type Amount = { amount: unknown };
type Payment = { amount: unknown; status: string; refunds?: Amount[] };
export function paymentAmount(value: unknown) { return Number(value ?? 0); }
export function paymentRefunds(payment: Payment) {
  return (payment.refunds ?? []).reduce((sum, refund) => sum + paymentAmount(refund.amount), 0);
}
export function netFilePayment(payment: Payment) {
  if (payment.status !== "CLEARED" && (payment.status !== "REFUNDED" || !payment.refunds?.length)) return 0;
  return Math.max(paymentAmount(payment.amount) - paymentRefunds(payment), 0);
}
export function fileBilling(file: { status: string; fileWorkflows: { finalAmount: unknown }[]; charges: { totalAmount: unknown }[]; payments: Payment[] }) {
  const workflowFees = file.fileWorkflows.reduce((sum, row) => sum + paymentAmount(row.finalAmount), 0);
  const extraCharges = file.charges.reduce((sum, row) => sum + paymentAmount(row.totalAmount), 0);
  const totalAmount = workflowFees + extraCharges;
  const totalPaid = file.payments.reduce((sum, row) => sum + netFilePayment(row), 0);
  return { workflowFees, extraCharges, totalAmount, totalPaid, outstanding: file.status === "CANCELLED" ? 0 : Math.max(totalAmount - totalPaid, 0) };
}
