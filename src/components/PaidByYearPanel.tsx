import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { debtService } from '../services/debtService';
import { supabase } from '../lib/supabaseClient';

/** Comptabilité (admins) : total validé par année depuis 2026. Une ligne s'ajoute chaque 1er janvier. */
export function PaidByYearPanel() {
  const annees = Array.from({ length: new Date().getFullYear() - 2025 }, (_, i) => 2026 + i);
  return <>{annees.map(annee => <PaidYear key={annee} annee={annee} />)}</>;
}

function PaidYear({ annee }: { annee: number }) {
  // undefined : chargement ; null : erreur (jamais un faux 0 €)
  const [total, setTotal] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    let actif = true;
    let attente: ReturnType<typeof setTimeout>;
    const charger = () =>
      debtService.getPaidTotal(annee).then(
        t => { if (actif) setTotal(t); },
        err => { console.error('Total payé indisponible:', err); if (actif) setTotal(null); }
      );
    charger();

    // Une validation modifie plusieurs dettes d'un coup : on recharge une seule fois, à la fin.
    const abonnement = supabase
      .channel(`paid-${annee}-panel`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'debts' }, () => {
        clearTimeout(attente);
        attente = setTimeout(charger, 500);
      })
      .subscribe();

    return () => {
      actif = false;
      clearTimeout(attente);
      abonnement.unsubscribe();
    };
  }, [annee]);

  return (
    <div className="bg-gray-50 rounded-lg p-3 mb-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <div className="mr-3 p-2 bg-green-100 rounded-lg">
            <Check className="h-5 w-5 text-green-600" />
          </div>
          <div>
            <h3 className="text-gray-800 font-medium text-sm">PAYÉ EN {annee}</h3>
            <p className="text-xs text-gray-500">Total payé par les membres</p>
          </div>
        </div>
        <div className="text-right">
          {total === undefined ? (
            <div className="text-sm text-gray-500">Chargement...</div>
          ) : total === null ? (
            <div className="text-sm text-red-500">Total indisponible</div>
          ) : (
            <div className="text-xl font-bold text-green-600 whitespace-nowrap">{total.toFixed(2)} €</div>
          )}
        </div>
      </div>
    </div>
  );
}
