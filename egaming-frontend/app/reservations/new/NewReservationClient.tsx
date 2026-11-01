// app/reservations/new/NewReservationClient.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { cloud, cloudApi, getAuthToken } from '@/lib/api';
import Calendar from 'react-calendar';
import 'react-calendar/dist/Calendar.css';

type PCMirror = {
  pc_id: string;
  name: string;
  online: boolean;
  state: 'available' | 'reserved' | 'in_session' | 'offline' | 'maintenance';
  installed_games: Array<string | { name: string }>;
};

const toGameName = (g: PCMirror['installed_games'][number]): string =>
  typeof g === 'string' ? g : (g?.name ?? '');

export default function NewReservationPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedPcId = searchParams.get('pc_id') || '';

  const [pcs, setPCs] = useState<PCMirror[]>([]);
  const [loading, setLoading] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    pc_id: preselectedPcId,
    start_time: '',
    end_time: '',
    center_id: 'main',
  });

  // Calendar State
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [busySlots, setBusySlots] = useState<any[]>([]);

  useEffect(() => {
    if (!getAuthToken()) { router.replace('/login'); return; }
    fetchPCs();
    fetchWallet();
  }, [router]);

  useEffect(() => {
    if (formData.pc_id) {
      fetchBusySlots(formData.pc_id);
    }
  }, [formData.pc_id]);

  const fetchPCs = async () => {
    try {
      const res = await cloud.listPCs('main');
      setPCs(res.data?.pcs || []);
    } catch (error) { toast.error('Erreur de chargement des PCs'); }
  };

  const fetchWallet = async () => {
    try {
      const res = await cloud.getWallet();
      setWalletBalance(res.data?.wallet?.balance ?? 0);
    } catch (error) {}
  };

  const fetchBusySlots = async (pcId: string) => {
    try {
      const res = await cloudApi.get(`/api/reservations/pc/${pcId}/calendar`);
      setBusySlots(res.data.reservations || []);
    } catch (error) { console.error(error); }
  };

  const durationMinutes = (() => {
    if (!formData.start_time || !formData.end_time) return 0;
    const s = new Date(formData.start_time).getTime();
    const e = new Date(formData.end_time).getTime();
    if (isNaN(s) || isNaN(e) || e <= s) return 0;
    return Math.floor((e - s) / 60000);
  })();

  const estimatedCost = parseFloat((durationMinutes * 0.10).toFixed(2));
  const hasEnoughFunds = walletBalance !== null && walletBalance >= estimatedCost;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!formData.pc_id) { toast.error('Sélectionnez un PC'); setLoading(false); return; }
      if (durationMinutes < 30) { toast.error('Durée minimum : 30 minutes'); setLoading(false); return; }
      
      // We still check if they have enough funds so the admin doesn't accept a request they can't pay for
      if (!hasEnoughFunds) { 
        toast.error(`Solde insuffisant : ${estimatedCost} TND requis, ${walletBalance} TND disponibles`); 
        setLoading(false); 
        return; 
      }

      // Check conflict
      const check = await cloudApi.get('/api/pcs/availability', {
        params: { pc_id: formData.pc_id, start: formData.start_time, end: formData.end_time },
      });
      if (!check.data.available) {
        toast.error('❌ Ce PC est déjà réservé sur ce créneau.');
        setLoading(false);
        return;
      }

      // 👇 CHANGED: Call the create endpoint instead of book-and-pay
      const res = await cloudApi.post('/api/reservations/create', {
        pc_id: formData.pc_id,
        start_time: formData.start_time,
        end_time: formData.end_time,
        center_id: formData.center_id
      });

      if (res.data?.status === 'ok') {
        toast.success(
          '✅ Demande envoyée ! En attente de l\'approbation de l\'administrateur.',
          { duration: 5000 }
        );
        router.push('/reservations');
      } else {
        toast.error(res.data?.message || 'Erreur');
      }
    } catch (error: any) {
      console.error('Reservation error:', error);
      const status = error?.response?.status;
      const data = error?.response?.data;
      
      if (status === 409) {
        toast.error('Ce créneau est déjà réservé.');
      } else {
        toast.error(data?.error || data?.message || 'Erreur lors de la demande');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6">
      <div className="max-w-4xl mx-auto">
        
        <div className="bg-gradient-to-r from-[#1a1a2e] to-[#16213e] rounded-2xl p-6 mb-8 border border-[#2a2a4a] flex justify-between items-center">
          <h1 className="text-2xl font-bold text-[#e94560]">📅 Nouvelle réservation</h1>
          <Link href="/dashboard" className="px-4 py-2 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-white">← Retour</Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* LEFT: Calendar View */}
          <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
            <h2 className="text-lg font-bold text-white mb-4">🗓️ Disponibilités du PC</h2>
            
            <style jsx global>{`
              .react-calendar { background: #0f0f23; border: 1px solid #2a2a4a; border-radius: 8px; color: white; }
              .react-calendar__tile { color: white; }
              .react-calendar__tile:enabled:hover { background-color: #2a2a4a; }
              .react-calendar__navigation button { color: white; }
              .react-calendar__month-view__weekdays__weekday { color: #e94560; }
              .react-calendar__tile--active { background: #e94560 !important; color: white !important; }
            `}</style>
            <Calendar 
              onChange={(val) => setSelectedDate(val as Date)} 
              value={selectedDate} 
            />

            <div className="mt-6">
              <h3 className="text-white font-bold mb-2">Créneaux réservés le {selectedDate.toLocaleDateString('fr-FR')} :</h3>
              {busySlots.filter((slot: any) => new Date(slot.start_time).toDateString() === selectedDate.toDateString()).length === 0 ? (
                <div className="text-green-400 text-sm">✅ Aucune réservation, le PC est libre !</div>
              ) : (
                <ul className="space-y-2">
                  {busySlots.filter((slot: any) => new Date(slot.start_time).toDateString() === selectedDate.toDateString()).map((slot: any, i: number) => (
                    <li key={i} className="text-sm bg-red-500/10 text-red-400 p-2 rounded border border-red-500/20">
                      ⛔ {new Date(slot.start_time).toLocaleTimeString('fr-FR', { timeStyle: 'short' })} → {new Date(slot.end_time).toLocaleTimeString('fr-FR', { timeStyle: 'short' })}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* RIGHT: Form */}
          <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
            <h2 className="text-lg font-bold text-white mb-4">📝 Détails de la demande</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-gray-400 text-sm mb-1">PC *</label>
                <select
                  value={formData.pc_id}
                  onChange={(e) => setFormData({ ...formData, pc_id: e.target.value })}
                  className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white focus:border-[#e94560]"
                  required
                >
                  <option value="">Sélectionner un PC</option>
                  {pcs.map((pc) => (
                    <option key={pc.pc_id} value={pc.pc_id} disabled={pc.state === 'maintenance'}>
                      {pc.name} {pc.state === 'offline' ? '(Hors ligne)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-gray-400 text-sm mb-1">Début *</label>
                <input
                  type="datetime-local"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                  className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white focus:border-[#e94560]"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm mb-1">Fin *</label>
                <input
                  type="datetime-local"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                  className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white focus:border-[#e94560]"
                  required
                />
              </div>

              <div className="bg-[#0f0f23] rounded-lg p-4">
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-gray-500">Durée estimée</span>
                  <span className="text-white font-bold">{durationMinutes > 0 ? `${durationMinutes} min` : '—'}</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-gray-500">Coût estimé</span>
                  <span className="text-[#e94560] font-bold">{durationMinutes > 0 ? `${estimatedCost.toFixed(2)} TND` : '—'}</span>
                </div>
                <div className="flex justify-between text-sm mt-1 pt-2 border-t border-[#2a2a4a]">
                  <span className="text-gray-500">Votre solde</span>
                  <span className={`font-bold ${hasEnoughFunds ? 'text-green-400' : 'text-red-400'}`}>
                    {walletBalance !== null ? `${walletBalance.toFixed(2)} TND` : '…'}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || durationMinutes < 30 || !hasEnoughFunds}
                className="w-full bg-[#e94560] text-white py-3 rounded-lg font-semibold hover:bg-[#c73652] transition disabled:opacity-50"
              >
                {loading ? '⏳ Traitement…' : '🚀 Envoyer la demande'}
              </button>
              
              <p className="text-xs text-gray-500 text-center mt-2">
                * Le paiement sera débité uniquement après l'approbation de l'administrateur.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}