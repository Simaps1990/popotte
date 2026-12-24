import { describe, it, expect, vi } from 'vitest';

type Ligne = { id: number; amount: string; status: string; updated_at: string };
const base = vi.hoisted(() => ({ lignes: [] as Ligne[], erreur: null as Error | null }));

// Fausse table debts : applique les filtres et, comme Supabase, ne rend jamais plus de 1000 lignes.
vi.mock('../lib/supabaseClient', () => ({
  supabase: {
    from: () => {
      let r = base.lignes;
      const q = {
        select: () => q,
        eq: (c: 'status', v: string) => { r = r.filter(l => l[c] === v); return q; },
        gte: (c: 'updated_at', v: string) => { r = r.filter(l => Date.parse(l[c]) >= Date.parse(v)); return q; },
        lt: (c: 'updated_at', v: string) => { r = r.filter(l => Date.parse(l[c]) < Date.parse(v)); return q; },
        order: () => { r = [...r].sort((a, b) => a.id - b.id); return q; },
        range: async (a: number, b: number) => ({ data: base.erreur ? null : r.slice(a, Math.min(b + 1, a + 1000)), error: base.erreur }),
      };
      return q;
    },
  },
}));

import { debtService } from './debtService';

const dette = (id: number, amount: string, updated_at: string, status = 'paid') => ({ id, amount, updated_at, status });

describe('getPaidTotal', () => {
  it('additionne toutes les dettes payées, même au-delà de 1000', async () => {
    base.lignes = Array.from({ length: 2000 }, (_, i) => dette(i, '1.50', '2026-06-01T10:00:00Z'));
    expect(await debtService.getPaidTotal(2026)).toBe(3000);
  });

  it("coupe l'année à minuit heure de Paris et ignore les dettes non payées", async () => {
    base.lignes = [
      dette(1, '1', '2025-12-31T23:59:59+01:00'),
      dette(2, '10', '2026-01-01T00:00:00+01:00'),
      dette(3, '100', '2026-12-31T23:59:59+01:00'),
      dette(4, '1000', '2027-01-01T00:00:00+01:00'),
      dette(5, '5', '2026-05-01T10:00:00Z', 'payment_pending'),
      dette(6, '5', '2026-05-01T10:00:00Z', 'unpaid'),
    ];
    expect(await debtService.getPaidTotal(2026)).toBe(110);
    expect(await debtService.getPaidTotal(2027)).toBe(1000);
  });

  it('échoue au lieu de rendre un faux total', async () => {
    base.erreur = new Error('hors ligne');
    await expect(debtService.getPaidTotal(2026)).rejects.toThrow('hors ligne');
    base.erreur = null;
  });
});
