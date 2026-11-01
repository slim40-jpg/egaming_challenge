'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { cloud } from '@/lib/api';
import Link from 'next/link';
import TournamentIntro from '@/components/Tournament'; 

export default function TournamentPage() {
  const router = useRouter();
  
  // 👇 State for the 5-second video intro
  const [showIntro, setShowIntro] = useState(true);

  const [tournamentName, setTournamentName] = useState('CSTAM Championship');
  const [game, setGame] = useState('Valorant');
  const [teams, setTeams] = useState<string[]>(['Team Alpha', 'Team Bravo', 'Team Charlie', 'Team Delta']);
  const [loading, setLoading] = useState(false);
  const [bracket, setBracket] = useState<any>(null);

  const addTeam = () => {
    if (teams.length >= 8) return toast.error("Max 8 teams for this demo");
    setTeams([...teams, `Team ${teams.length + 1}`]);
  };

  const removeTeam = (index: number) => {
    if (teams.length <= 2) return toast.error("Min 2 teams");
    const newTeams = teams.filter((_, i) => i !== index);
    setTeams(newTeams);
  };

  const handleTeamChange = (index: number, value: string) => {
    const newTeams = [...teams];
    newTeams[index] = value;
    setTeams(newTeams);
  };

  const generateBracket = async () => {
    if (!tournamentName) return toast.error("Enter a tournament name");
    if (teams.some(t => !t.trim())) return toast.error("Team names cannot be empty");

    setLoading(true);
    try {
      const res = await cloud.createTournament(tournamentName, game, teams);
      const tId = res.data.tournament_id;
      
      const fetchRes = await cloud.getTournament(tId);
      setBracket(fetchRes.data.tournament);
      toast.success("Bracket generated successfully!");
    } catch (error) {
      toast.error("Erreur lors de la génération");
    } finally {
      setLoading(false);
    }
  };

  const startMatch = async (team1: string, team2: string) => {
    toast.success(`⚙️ Auto-assignment: PCs 1-5 for ${team1}, PCs 6-10 for ${team2}`);
  };

  // 👇 Show the 5s Intro Video first
  if (showIntro) {
    return <TournamentIntro onFinish={() => setShowIntro(false)} />;
  }

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6 text-white">
      <div className="max-w-6xl mx-auto">
        
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-[#e94560]">🏆 Tournaments</h1>
            <p className="text-gray-400">Create brackets and auto-assign PCs.</p>
          </div>
          <Link href="/dashboard" className="px-4 py-2 bg-[#1a1a2e] rounded-lg border border-[#2a2a4a]">
            ← Retour
          </Link>
        </div>

        {!bracket ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#1a1a2e] p-6 rounded-xl border border-[#2a2a4a]">
              <h2 className="text-xl font-bold mb-4">Setup Tournament</h2>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Tournament Name</label>
                  <input 
                    value={tournamentName} 
                    onChange={(e) => setTournamentName(e.target.value)}
                    className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded p-2 text-white" 
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Game</label>
                  <select 
                    value={game} 
                    onChange={(e) => setGame(e.target.value)}
                    className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded p-2 text-white"
                  >
                    <option>Valorant</option>
                    <option>Counter-Strike 2</option>
                    <option>League of Legends</option>
                    <option>FIFA 24</option>
                  </select>
                </div>
              </div>

              <div className="mt-6">
                <label className="block text-sm text-gray-400 mb-2">Teams ({teams.length})</label>
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                  {teams.map((team, i) => (
                    <div key={i} className="flex gap-2">
                      <input
                        value={team}
                        onChange={(e) => handleTeamChange(i, e.target.value)}
                        className="flex-1 bg-[#0f0f23] border border-[#2a2a4a] rounded px-3 py-2 text-white focus:border-[#e94560]"
                      />
                      <button onClick={() => removeTeam(i)} className="px-3 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30">
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <button onClick={addTeam} className="mt-3 text-sm text-[#e94560] hover:underline">
                  + Add Team
                </button>
              </div>

              <button 
                onClick={generateBracket} 
                disabled={loading}
                className="w-full mt-6 bg-[#e94560] py-3 rounded-lg font-bold hover:bg-[#c73652] disabled:opacity-50"
              >
                {loading ? 'Génération...' : '🚀 Generate Bracket'}
              </button>
            </div>

            <div className="bg-[#1a1a2e] p-6 rounded-xl border border-[#2a2a4a] flex flex-col items-center justify-center text-center">
              <div className="text-6xl mb-4">🏆</div>
              <h2 className="text-xl font-bold mb-2">LAN Bracket Engine</h2>
              <p className="text-gray-400 text-sm mb-6">
                Generate a tournament bracket and automatically assign available gaming PCs.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-[#1a1a2e] p-8 rounded-xl border border-[#2a2a4a] overflow-x-auto">
            <div className="flex justify-between items-center mb-8 border-b border-[#2a2a4a] pb-4">
              <div>
                <h2 className="text-2xl font-bold text-white">{bracket.name}</h2>
                <span className="text-[#e94560] font-semibold">{bracket.game}</span>
              </div>
              <button onClick={() => setBracket(null)} className="text-sm text-gray-400 hover:text-white">
                Reset Bracket
              </button>
            </div>

            <div className="flex gap-16 items-center min-w-max">
              <div className="space-y-8">
                <h3 className="text-center text-gray-500 font-bold uppercase text-xs tracking-wider mb-4">Semi-Finals</h3>
                
                <div className="bg-[#0f0f23] rounded-lg border border-[#2a2a4a] w-64 shadow-lg">
                  <div className="flex justify-between p-3 border-b border-[#2a2a4a]">
                    <span>{bracket.teams[0]?.name}</span>
                    <span className="text-gray-500">vs</span>
                    <span>{bracket.teams[1]?.name}</span>
                  </div>
                  <button onClick={() => startMatch(bracket.teams[0]?.name, bracket.teams[1]?.name)} className="w-full py-2 text-xs font-bold bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-b-lg transition">
                    ▶ Start Match (Auto-Assign PCs)
                  </button>
                </div>

                <div className="bg-[#0f0f23] rounded-lg border border-[#2a2a4a] w-64 shadow-lg">
                  <div className="flex justify-between p-3 border-b border-[#2a2a4a]">
                    <span>{bracket.teams[2]?.name}</span>
                    <span className="text-gray-500">vs</span>
                    <span>{bracket.teams[3]?.name}</span>
                  </div>
                  <button onClick={() => startMatch(bracket.teams[2]?.name, bracket.teams[3]?.name)} className="w-full py-2 text-xs font-bold bg-green-500/20 text-green-400 hover:bg-green-500/30 rounded-b-lg transition">
                    ▶ Start Match (Auto-Assign PCs)
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-around h-40 w-8">
                <div className="h-1/2 w-full border-t-2 border-r-2 border-[#2a2a4a] rounded-tr-lg"></div>
              </div>

              <div className="space-y-8">
                <h3 className="text-center text-[#e94560] font-bold uppercase text-xs tracking-wider mb-4">Grand Final</h3>
                <div className="bg-[#0f0f23] rounded-lg border-2 border-[#e94560]/50 w-64 shadow-[0_0_15px_rgba(233,69,96,0.2)]">
                  <div className="flex justify-between p-3 border-b border-[#2a2a4a]">
                    <span className="text-gray-500 italic">Winner Match 1</span>
                    <span className="text-gray-500">vs</span>
                    <span className="text-gray-500 italic">Winner Match 2</span>
                  </div>
                  <div className="w-full py-2 text-xs text-center text-gray-600">Waiting for semi-finals...</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}