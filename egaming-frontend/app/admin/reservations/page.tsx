'use client';

import { useEffect, useState } from 'react';
import { cloudApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

export default function AdminReservationsPage() {
  const router = useRouter();
  const [reservations, setReservations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReservations();
  }, []);

  const fetchReservations = async () => {
    try {
      const res = await cloudApi.get('/api/admin/reservations');
      setReservations(res.data.reservations || []);
    } catch (error) {
      toast.error('Erreur de chargement');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id: string, action: 'approve' | 'reject') => {
    try {
      await cloudApi.post(`/api/admin/reservations/${id}/${action}`);
      toast.success(`Réservation ${action === 'approve' ? 'approuvée' : 'rejetée'}`);
      fetchReservations();
    } catch (error) {
      toast.error('Erreur lors de l\'action');
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-white">📅 Demandes de Réservation</h1>
          <button onClick={() => router.push('/dashboard')} className="px-4 py-2 bg-[#1a1a2e] text-white rounded-lg">← Retour</button>
        </div>

        {loading ? (
          <div className="text-gray-500 text-center py-12">Chargement...</div>
        ) : reservations.length === 0 ? (
          <div className="text-gray-500 text-center py-12">Aucune demande en attente</div>
        ) : (
          <div className="space-y-4">
            {reservations.map((r) => (
              <div key={r.id} className={`bg-[#1a1a2e] p-5 rounded-xl border flex justify-between items-center ${
                r.status === 'pending' ? 'border-yellow-500/50' : 'border-green-500/50'
              }`}>
                <div>
                  <div className="text-white font-bold text-lg">{r.user_name}</div>
                  <div className="text-gray-400 text-sm">{r.email}</div>
                  <div className="text-gray-300 text-sm mt-2">
                    🖥️ PC: <span className="font-mono text-[#e94560]">{r.pc_id}</span>
                  </div>
                  <div className="text-gray-300 text-sm">
                    🕒 {new Date(r.start_time).toLocaleString('fr-FR')} → {new Date(r.end_time).toLocaleTimeString('fr-FR')}
                  </div>
                </div>

                <div className="flex gap-3">
                  {r.status === 'pending' ? (
                    <>
                      <button onClick={() => handleAction(r.id, 'reject')} className="px-4 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30">Rejeter</button>
                      <button onClick={() => handleAction(r.id, 'approve')} className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-bold">Accepter</button>
                    </>
                  ) : (
                    <span className="text-green-400 font-bold bg-green-500/10 px-3 py-1 rounded-full">✅ Acceptée</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}