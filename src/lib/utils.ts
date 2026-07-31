import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
 
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Construit un lien PayPal.me avec le montant pré-rempli.
 * Format officiel : https://www.paypal.me/<handle>/<montant><DEVISE> (ex: /12.30EUR).
 * PayPal.me ne permet PAS de pré-remplir un motif/note via l'URL : le motif
 * doit rester indiqué à l'utilisateur dans l'app.
 */
export function buildPaypalMeUrl(handle: string, amount: number): string {
  const base = `https://www.paypal.me/${handle}`;
  return amount > 0 ? `${base}/${amount.toFixed(2)}EUR` : base;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
}
