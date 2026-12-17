import Razorpay from 'razorpay';
import { env } from './env.js';

/* The client is created lazily. The server must still boot without
   payment keys — the catalogue, auth and cart all work without them —
   so a missing key becomes a clear 503 on the payment route rather
   than a crash at startup. */
let client = null;

export const isPaymentConfigured = () =>
  Boolean(env.razorpay.keyId && env.razorpay.keySecret);

export function getRazorpay() {
  if (!isPaymentConfigured()) return null;
  if (!client) {
    client = new Razorpay({
      key_id: env.razorpay.keyId,
      key_secret: env.razorpay.keySecret,
    });
  }
  return client;
}

/* Razorpay works in the smallest currency unit. Our money is whole
   rupees everywhere else, so conversion happens here and nowhere else. */
export const toPaise = (rupees) => Math.round(rupees * 100);
export const toRupees = (paise) => Math.round(paise / 100);
