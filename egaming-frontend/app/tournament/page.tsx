'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { cloud } from '@/lib/api';
import Link from 'next/link';
import TournamentIntro from '@/components/Tournament'; // 👈 Import the Intro

export default function PlayerTournamentsPage() {
  const router = useRouter();

  // 👇 State to control the 5s video intro
  const [showIntro, setShowIntro] = useState(true);

  const [tournaments, setTournaments] = useState<any[]>([]);
  const [pcs, setPcs] = useState<any[]>([]);
  const [selectedTournament, setSelectedTournament] = useState<any>(null);
  
  // Form State
  const [teamName, setTeamName] = useState('');
  const [selectedPcs, setSelectedPcs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // We only fetch data if the intro is finished (to save bandwidth)
    if (!showIntro) {
      fetchTournaments();
      fetchPCs();
    }
  }, [showIntro]);

  const fetchTournaments = async () => {
    try {
      const res = await cloud.getUpcomingTournaments();
      setTournaments(res.data.tournaments || []);
    } catch (e) { toast.error('Erreur de chargement'); }
  };

  const fetchPCs = async () => {
    try {
      const res = await cloud.listPCs('main');
      // Only show available PCs
      setPcs((res.data.pcs || []).filter((p: any) => p.state === 'available'));
    } catch (e) { console.error(e); }
  };

  const togglePcSelection = (pcId: string) => {
    if (selectedPcs.includes(pcId)) {
      setSelectedPcs(selectedPcs.filter(id => id !== pcId));
    } else {
      if (selectedPcs.length >= 5) return toast.error('You can only select 5 PCs per team');
      setSelectedPcs([...selectedPcs, pcId]);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName) return toast.error('Enter a team name');
    if (selectedPcs.length !== 5) return toast.error('You must select exactly 5 PCs');

    setLoading(true);
    try {
      await cloud.registerTournament(selectedTournament.id, teamName, selectedPcs);
      toast.success('✅ Team registered successfully!');
      setSelectedTournament(null);
      setTeamName('');
      setSelectedPcs([]);
      fetchPCs(); // Refresh PCs list
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  // 👇 1. Show the video intro first
  if (showIntro) {
    return <TournamentIntro onFinish={() => setShowIntro(false)} />;
  }

  // 👇 2. Once finished, show the actual tournament page
  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6 text-white">
      <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-[#e94560]">🏆 LAN Tournaments</h1>
          <Link href="/dashboard" className="px-4 py-2 bg-[#1a1a2e] rounded-lg border border-[#2a2a4a]">
            ← Retour
          </Link>
        </div>

        {!selectedTournament ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {tournaments.length === 0 ? (
              <div className="text-gray-500">No upcoming tournaments at the moment.</div>
            ) : (
              tournaments.map(t => (
                <div key={t.id} className="bg-[#1a1a2e] p-6 rounded-xl border border-[#2a2a4a] flex flex-col justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-white">{t.name}</h2>
                    <span className="text-[#e94560] font-semibold">{t.game}</span>
                    <div className="mt-4 text-gray-400 text-sm">
                      🕒 Starts: {t.start_time ? new Date(t.start_time).toLocaleString() : 'TBD'}
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedTournament(t)}
                    className="mt-6 w-full bg-[#e94560] py-2 rounded-lg font-bold hover:bg-[#c73652] transition"
                  >
                    Register Team
                  </button>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="bg-[#1a1a2e] p-8 rounded-xl border border-[#2a2a4a]">
            <button onClick={() => setSelectedTournament(null)} className="text-sm text-gray-400 mb-4 hover:text-white">
              ← Back to tournaments
            </button>
            <h2 className="text-2xl font-bold mb-6 text-[#e94560]">Register for {selectedTournament.name}</h2>
            
            <form onSubmit={handleRegister} className="space-y-6">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Team Name</label>
                <input 
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white focus:border-[#e94560]"
                  placeholder="Enter your team name"
                  required
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Select 5 Available PCs ({selectedPcs.length}/5)
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {pcs.map(pc => (
                    <div 
                      key={pc.pc_id}
                      onClick={() => togglePcSelection(pc.pc_id)}
                      className={`cursor-pointer p-4 rounded-lg border-2 text-center transition ${
                        selectedPcs.includes(pc.pc_id) 
                          ? 'border-[#e94560] bg-[#e94560]/10' 
                          : 'border-[#2a2a4a] bg-[#0f0f23] hover:border-gray-500'
                      }`}
                    >
                      <div className="font-bold">{pc.name}</div>
                      <div className="text-xs text-gray-500">{pc.pc_id.split('-')[0]}</div>
                    </div>
                  ))}
                </div>
              </div>

              <button 
                type="submit" 
                disabled={loading}
                className="w-full bg-green-500 py-3 rounded-lg font-bold text-white hover:bg-green-600 transition disabled:opacity-50"
              >
                {loading ? 'Registering...' : '✅ Confirm Registration'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}