import Stripe from "stripe";

let cliente: Stripe | null = null;
export function stripe() {
  if (!cliente) cliente = new Stripe(process.env.STRIPE_SECRET_KEY!);
  return cliente;
}
export const SITE = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
