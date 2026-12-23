import React, { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import AdminPaymentNotificationCard from "../../components/admin/AdminPaymentNotificationCard";
import { useRealTimeSubscriptions, useCacheInvalidation } from "../../hooks/useRealTimeSubscriptions";
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { toast } from 'react-hot-toast';

interface PaymentNotification {
  notification_id: string;
  user_id: string;
  user_email: string;
  user_username: string;
  user_full_name: string;
  total_amount: string;
  notified_at: string;
}

const PaymentsToVerify: React.FC = () => {
  const [notifications, setNotifications] = useState<PaymentNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);
  const [toRefuse, setToRefuse] = useState<PaymentNotification | null>(null);

  // Hook pour l'invalidation du cache
  const { invalidateCache } = useCacheInvalidation();

  // Callback pour les changements de notifications de paiement
  const handlePaymentNotificationChange = React.useCallback(() => {
    fetchNotifications();
  }, []);

  // Abonnements temps réel
  useRealTimeSubscriptions({
    onPaymentNotificationChange: handlePaymentNotificationChange
  });

  const fetchNotifications = async () => {
    setLoading(true);
    setError(null);
    
    // Invalider le cache avant de récupérer les données
    invalidateCache();
    
    const { data, error } = await supabase.rpc("rpc_payments_to_verify");
    if (error) {
      setError(error.message);
      toast.error('Erreur lors du chargement des notifications');
    } else {
      setNotifications(data || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line
  }, []);

  const handleValidate = async (notification_id: string) => {
    setProcessing(notification_id);
    
    try {
      // Mise à jour optimiste - retirer immédiatement la notification de la liste
      const previousNotifications = [...notifications];
      setNotifications(current => current.filter(n => n.notification_id !== notification_id));
      
      const { error } = await supabase.rpc("validate_payment_notification", {
        notif_id: notification_id,
      });

      if (error) {
        console.error('Erreur lors de la validation:', error);
        // Restaurer la liste en cas d'erreur
        setNotifications(previousNotifications);
        toast.error('Erreur lors de la validation : ' + error.message);
      } else {
        // Succès confirmé côté serveur uniquement
        toast.success('Paiement confirmé avec succès');
        // Forcer une actualisation pour s'assurer de la cohérence
        await fetchNotifications();
      }
    } catch (err) {
      console.error('Erreur inattendue lors de la validation:', err);
      toast.error('Erreur inattendue lors de la validation');
      await fetchNotifications();
    } finally {
      setProcessing(null);
    }
  };

  const handleCancel = async (notification_id: string) => {
    setProcessing(notification_id);
    
    try {
      // Mise à jour optimiste - retirer immédiatement la notification de la liste
      const previousNotifications = [...notifications];
      setNotifications(current => current.filter(n => n.notification_id !== notification_id));
      
      const { error } = await supabase.rpc("cancel_payment_notification", {
        notif_id: notification_id,
      });

      if (error) {
        console.error('Erreur lors de l\'annulation:', error);
        // Restaurer la liste en cas d'erreur
        setNotifications(previousNotifications);
        toast.error('Erreur lors de l\'annulation : ' + error.message);
      } else {
        // Succès confirmé côté serveur uniquement
        toast.success('Paiement refusé');
        // Forcer une actualisation pour s'assurer de la cohérence
        await fetchNotifications();
      }
    } catch (err) {
      console.error('Erreur inattendue lors de l\'annulation:', err);
      toast.error('Erreur inattendue lors de l\'annulation');
      await fetchNotifications();
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="min-h-screen bg-white pb-16">
      <main className="container mx-auto px-4 py-6 max-w-2xl bg-white">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-[#10182a]">Paiements à vérifier</h1>
          <button
            className="flex items-center space-x-2 px-4 py-2 rounded-md bg-gradient-to-r from-[#10182a] to-[#2a4365] text-white hover:opacity-90 transition-opacity"
            onClick={() => window.history.back()}
          >
            <span>Retour</span>
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg>
          </button>
        </div>
    <div className="space-y-6">
      <div className="flex justify-center">
        <div className="bg-white border border-orange-200 rounded-lg shadow-sm px-8 py-4 text-center">
          <div className="text-2xl font-bold text-orange-600">{notifications.length}</div>
          <div className="text-sm text-gray-600">Paiements à vérifier</div>
        </div>
      </div>
      {loading && (
        <div className="space-y-3 mt-2">
          {[1, 2, 3].map(i => (
            <div key={i} className={`anim-fadeInUp delay-${i} rounded-xl border border-gray-100 p-4`} style={{boxShadow: '0 1px 4px rgba(0,0,0,0.06)'}}>
              <div className="flex items-center justify-between mb-3">
                <div className="skeleton h-4 w-2/5" />
                <div className="skeleton h-6 w-24 rounded-full" />
              </div>
              <div className="skeleton h-3.5 w-full mb-2" />
              <div className="skeleton h-8 w-1/3 rounded-lg mt-3" />
            </div>
          ))}
        </div>
      )}
      {error && (
        <div className="text-center p-8 bg-red-50 rounded-lg">
          <p className="text-red-500">Erreur : {error}</p>
        </div>
      )}
      {!loading && !error && notifications.length === 0 && (
        <div className="text-center p-8 bg-white rounded-lg">
          <p className="text-gray-500">Aucun paiement à vérifier.</p>
        </div>
      )}
      {!loading && !error && notifications.length > 0 && (
        <div className="space-y-4">
          {notifications.map((notif) => (
            <AdminPaymentNotificationCard
              key={notif.notification_id}
              id={notif.notification_id}
              amount={parseFloat(notif.total_amount)}
              notifiedAt={notif.notified_at}
              userName={notif.user_full_name || notif.user_username || notif.user_email}
              userEmail={notif.user_email}
              onConfirm={() => handleValidate(notif.notification_id)}
              onDelete={() => setToRefuse(notif)}
              processing={processing === notif.notification_id}
            />
          ))}
        </div>
      )}
    </div>
  </main>
  {toRefuse && (
    <ConfirmSheet
      open
      danger
      title={`Refuser le paiement de ${parseFloat(toRefuse.total_amount).toFixed(2).replace('.', ',')} € ?`}
      description={`La déclaration de ${toRefuse.user_full_name || toRefuse.user_username || toRefuse.user_email} sera supprimée.`}
      confirmLabel="Refuser le paiement"
      onConfirm={() => { handleCancel(toRefuse.notification_id); setToRefuse(null); }}
      onCancel={() => setToRefuse(null)}
    />
  )}
</div>

  );
};

export default PaymentsToVerify;
