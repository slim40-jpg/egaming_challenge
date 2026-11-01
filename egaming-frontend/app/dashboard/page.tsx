'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { cloud, local, getAuthToken } from '@/lib/api';
import FloorMap3D, { PCData, Position } from '@/components/FloorMap3D'; 

type PCMirror = {
  pc_id: string;
  hostname: string;
  online: boolean;
  state: 'available' | 'reserved' | 'in_session' | 'offline' | 'maintenance';
  installed_games: string[];
  last_sync: string | null;
  map_position?: { x: number, y: number, z: number }; 
};

const stateColor = { available: 'text-green-400', reserved: 'text-yellow-400', in_session: 'text-blue-400', offline: 'text-gray-500', maintenance: 'text-red-400' };
const stateEmoji = { available: '🟢', reserved: '🟡', in_session: '🔵', offline: '⚫', maintenance: '🔧' };
const toGameName = (g: any): string => typeof g === 'string' ? g : (g?.name ?? '');

export default function Dashboard() {
  const router = useRouter();
  const [pcs, setPcs] = useState<PCMirror[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  
  // View State
  const [viewMode, setViewMode] = useState<'grid' | '3d'>('grid');
  const [isEditingMap, setIsEditingMap] = useState(false);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) { router.push('/login'); return; }

    const raw = localStorage.getItem('cloud_user') || localStorage.getItem('user');
    if (raw) {
      try {
        const u = JSON.parse(raw);
        setUser(u);
        setIsAdmin(u?.role === 'admin');
      } catch {}
    }

    loadPCs();
    
    // 👇 Only refresh if we are NOT editing the map
    const interval = setInterval(() => {
      if (!isEditingMap) {
        loadPCs();
      }
    }, 8000);
    
    return () => clearInterval(interval);
  }, [isEditingMap]);

  const loadPCs = async () => {
    try {
    
      const r = await local.getPCs(); 
      setPcs(r.data.pcs || []);
    } catch (e: any) {
      console.error('Failed to load PCs:', e?.message);
      // Fallback: if local is down, try cloud so the UI doesn't break
      try {
        const r2 = await cloud.listPCs('main');
        setPcs(r2.data.pcs || []);
      } catch (e2) {
        console.error('Cloud fallback failed too');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleMovePC = async (pcId: string, newPos: Position) => {
    // Optimistic UI update
    setPcs(prev => prev.map(pc => pc.pc_id === pcId ? { ...pc, map_position: newPos } : pc));
    
    try {
      await local.updatePCPosition(pcId, newPos);
    } catch (error: any) {
      console.error("❌ SAVE ERROR:", error.response?.data || error.message);
      toast.error('Erreur de sauvegarde de la position');
      loadPCs(); // Revert UI
    }
  };

  const logout = () => { localStorage.clear(); router.push('/login'); };

  const handleMapClick = (pcId: string) => {
    if (isEditingMap) return;
    const pc = pcs.find(p => p.pc_id === pcId);
    if (isAdmin) {
      router.push(`/admin/pc/${encodeURIComponent(pcId)}`);
    } else {
      if (pc?.state === 'available') {
        router.push(`/reservations/new?pc_id=${encodeURIComponent(pcId)}`);
      } else {
        toast.error('Ce PC est indisponible pour le moment.');
      }
    }
  };

  const mapPcs: PCData[] = pcs.map(pc => ({
    pc_id: pc.pc_id,
    hostname: pc.hostname,
    state: pc.state,
    map_position: pc.map_position
  }));

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-8 flex-wrap gap-4">
          <h1 className="text-3xl font-bold text-white">🎮 Ninety Gaming House</h1>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 mr-2">
              <span className="text-gray-400 text-sm">👤 {user?.username}</span>
              {isAdmin && <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-bold">ADMIN</span>}
            </div>
            <Link href="/profil" className="px-3 py-1.5 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-sm text-white hover:border-[#e94560] transition">👤 Mon Profil</Link>
            {isAdmin && <Link href="/admin/users" className="px-3 py-1.5 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-sm text-white hover:border-[#e94560] transition">👥 Utilisateurs</Link>}
            <button onClick={logout} className="px-3 py-1.5 bg-[#2a2a4a] rounded-lg text-white hover:bg-[#3a3a5a] text-sm transition">Déconnexion</button>
          </div>
        </div>

        {/* View & Edit Toggle */}
        <div className="flex justify-end items-center gap-4 mb-4">
          
          {viewMode === '3d' && isAdmin && (
            <button
              onClick={() => setIsEditingMap(!isEditingMap)}
              className={`px-6 py-2 rounded-lg font-bold transition shadow-lg ${
                isEditingMap 
                  ? 'bg-yellow-500 text-black shadow-yellow-500/50' 
                  : 'bg-[#1a1a2e] text-yellow-400 border border-yellow-400/50 hover:bg-yellow-400/10'
              }`}
            >
              {isEditingMap ? '✅ Terminé' : '🛠️ Mode Édition'}
            </button>
          )}

          <div className="bg-[#1a1a2e] p-1 rounded-lg border border-[#2a2a4a] inline-flex">
            <button onClick={() => { setViewMode('grid'); setIsEditingMap(false); }} className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${viewMode === 'grid' ? 'bg-[#e94560] text-white' : 'text-gray-400 hover:text-white'}`}>🗂️ Vue Liste</button>
            <button onClick={() => setViewMode('3d')} className={`px-4 py-1.5 rounded-md text-sm font-medium transition ${viewMode === '3d' ? 'bg-[#e94560] text-white' : 'text-gray-400 hover:text-white'}`}>🗺️ Vue 3D</button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-500">Chargement…</div>
        ) : pcs.length === 0 ? (
          <div className="text-center py-12 text-gray-500">Aucun PC synchronisé pour le moment</div>
        ) : viewMode === '3d' ? (
          <div className="mb-8">
            <FloorMap3D 
              pcs={mapPcs} 
              isEditMode={isEditingMap} 
              onSelectPC={handleMapClick}
              onMovePC={handleMovePC} 
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {pcs.map((pc) => (
              <div key={pc.pc_id} className="bg-[#1a1a2e] rounded-xl p-4 border border-[#2a2a4a] flex flex-col">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="text-lg font-bold text-white">{pc.hostname}</h2>
                  <span className={`text-sm ${stateColor[pc.state]}`}>{stateEmoji[pc.state]} {pc.state}</span>
                </div>
                <div className="text-xs text-gray-500 mb-3">{pc.installed_games.length} jeu(x) installé(s)</div>
                <div className="flex flex-wrap gap-1 mb-3 max-h-20 overflow-y-auto">
                  {pc.installed_games.slice(0, 6).map((g, i) => (
                    <span key={i} className="text-xs bg-[#0f0f23] text-gray-300 px-2 py-1 rounded">{toGameName(g)}</span>
                  ))}
                  {pc.installed_games.length > 6 && <span className="text-xs text-gray-500">+{pc.installed_games.length - 6}</span>}
                </div>
                {!isAdmin && (
                  <Link href={`/reservations/new?pc_id=${encodeURIComponent(pc.pc_id)}`} className={`block text-center py-2 rounded-lg font-semibold transition ${pc.state === 'available' ? 'bg-[#e94560] text-white hover:bg-[#c73652]' : 'bg-[#2a2a4a] text-gray-500 cursor-not-allowed'}`} onClick={(e) => pc.state !== 'available' && e.preventDefault()}>
                    {pc.state === 'available' ? 'Réserver' : 'Indisponible'}
                  </Link>
                )}
                {isAdmin && (
                  <Link href={`/admin/pc/${encodeURIComponent(pc.pc_id)}`} className="mt-2 block text-center py-1.5 rounded-lg text-xs font-semibold bg-[#2a2a4a] text-yellow-400 hover:bg-[#3a3a5a] transition">
                    ⚙️ Admin
                  </Link>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}