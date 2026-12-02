// src/api/mpesaPoll.js
import { api } from './index';

const FINAL = new Set(['success', 'failed', 'timeout']);

export async function pollPaymentStatus(checkoutId, {
  intervalMs = 2000,
  timeoutMs = 120000,
} = {}) {
  const start = Date.now();

  while (Date.now() - start < timeoutMs) {
    try {
      const s = await api.getMpesaStatus(checkoutId);
      if (FINAL.has(s.status)) return s;
    } catch (err) {
      if (err?.response?.status === 404) return { status: 'unknown' };
      console.warn('Poll error:', err?.message || err);
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }

  // We stopped WAITING. M-Pesa did not say "no". Don't claim the payment failed.
  return { status: 'waiting', result_desc: "We haven't received M-Pesa's confirmation yet." };
}