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
  name?: string; 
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
  const [isMobile, setIsMobile] = useState(false);

  const [viewMode, setViewMode] = useState<'grid' | '3d'>('grid');
  const [isEditingMap, setIsEditingMap] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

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
      const formattedPcs = (r.data.pcs || []).map((pc: any) => ({
        ...pc,
        name: pc.hostname || pc.pc_id.split('-')[0] 
      }));
      setPcs(formattedPcs);
    } catch (e: any) {
      console.error('Failed to load PCs:', e?.message);
      try {
        const r2 = await cloud.listPCs('main');
        setPcs(r2.data.pcs || []);
      } catch (e2) {}
    } finally {
      setLoading(false);
    }
  };

  const handleMovePC = async (pcId: string, newPos: Position) => {
    setPcs(prev => prev.map(pc => pc.pc_id === pcId ? { ...pc, map_position: newPos } : pc));
    try {
      await local.updatePCPosition(pcId, newPos);
    } catch (error: any) {
      toast.error('Erreur de sauvegarde de la position');
      loadPCs(); 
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
    hostname: pc.name || pc.hostname, 
    state: pc.state,
    map_position: pc.map_position
  }));

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-4 md:p-6">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex justify-between items-center mb-6 md:mb-8 flex-wrap gap-4">
          <h1 className="text-2xl md:text-3xl font-bold text-white">🎮 Ninety Gaming House</h1>

          <div className="flex items-center gap-2 md:gap-3 flex-wrap">
            <div className="flex items-center gap-2 mr-2">
              <span className="text-gray-400 text-xs md:text-sm">👤 {user?.username}</span>
              {isAdmin && <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-bold">ADMIN</span>}
            </div>
            
            <Link href="/profil" className="px-3 py-1.5 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-xs md:text-sm text-white hover:border-[#e94560] transition">
              👤 Profil
            </Link>
            
            {isAdmin && (
              <Link href="/admin/users" className="hidden md:block px-3 py-1.5 bg-[#1a1a2e] border border-[#2a2a4a] rounded-lg text-sm text-white hover:border-[#e94560] transition">
                👥 Utilisateurs
              </Link>
            )}
            {isAdmin && (
             <Link href="/admin/tournament" className="px-3 py-1.5 bg-gradient-to-r from-yellow-500 to-orange-500 text-white rounded-lg text-sm font-semibold hover:opacity-90 transition">
              🏆 Tournois
            </Link>
          )}
            {!isAdmin && (
              <Link href="/tournament" className="px-3 py-1.5 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg text-sm font-semibold hover:opacity-90 transition">
                🏆 Tournois
              </Link>
            )}
            <button onClick={logout} className="px-3 py-1.5 bg-[#2a2a4a] rounded-lg text-white hover:bg-[#3a3a5a] text-xs md:text-sm transition">
              Déconnexion
            </button>
          </div>
        </div>

        {/* View Toggle (Visible on PC and Mobile) */}
        <div className="flex justify-between md:justify-end items-center gap-4 mb-4">
          
          {/* Edit mode is ONLY for admins on PC */}
          {!isMobile && viewMode === '3d' && isAdmin && (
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

          <div className="bg-[#1a1a2e] p-1 rounded-lg border border-[#2a2a4a] inline-flex w-full md:w-auto">
            <button onClick={() => { setViewMode('grid'); setIsEditingMap(false); }} className={`flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-medium transition ${viewMode === 'grid' ? 'bg-[#e94560] text-white' : 'text-gray-400 hover:text-white'}`}>🗂️ Liste</button>
            <button onClick={() => setViewMode('3d')} className={`flex-1 md:flex-none px-6 py-2 rounded-md text-sm font-medium transition ${viewMode === '3d' ? 'bg-[#e94560] text-white' : 'text-gray-400 hover:text-white'}`}>🗺️ Vue 3D</button>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="text-center py-12 text-gray-500">Chargement…</div>
        ) : pcs.length === 0 ? (
          <div className="text-center py-12 text-gray-500">Aucun PC synchronisé pour le moment</div>
        ) : viewMode === '3d' ? (
          
          /* 👇 3D VIEW (Visible on Mobile and PC) */
          <div className="mb-8 rounded-2xl overflow-hidden">
            <FloorMap3D
              pcs={mapPcs}
              isEditMode={isEditingMap} 
              onSelectPC={handleMapClick}
              onMovePC={handleMovePC}
            />
          </div>
          
        ) : (
          
          /* 👇 GRID VIEW */
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {pcs.map((pc) => (
              <div key={pc.pc_id} className="bg-[#1a1a2e] rounded-xl p-4 border border-[#2a2a4a] flex flex-col">
                <div className="flex justify-between items-center mb-2">
                  <h2 className="text-lg font-bold text-white truncate">{pc.name || pc.hostname}</h2>
                  <span className={`text-sm ${stateColor[pc.state]}`}>{stateEmoji[pc.state]} {pc.state}</span>
                </div>
                
                <div className="text-xs text-gray-500 mb-3">
                  {pc.installed_games.length} jeu(x) installé(s)
                </div>
                
                <div className="flex flex-wrap gap-1 mb-3 max-h-20 overflow-y-auto">
                  {pc.installed_games.slice(0, 6).map((g, i) => (
                    <span key={i} className="text-xs bg-[#0f0f23] text-gray-300 px-2 py-1 rounded">{toGameName(g)}</span>
                  ))}
                  {pc.installed_games.length > 6 && <span className="text-xs text-gray-500">+{pc.installed_games.length - 6}</span>}
                </div>

                {!isAdmin && (
                  <Link 
                    href={`/reservations/new?pc_id=${encodeURIComponent(pc.pc_id)}`} 
                    className={`block text-center py-2 rounded-lg font-semibold transition ${
                      pc.state === 'available' 
                        ? 'bg-[#e94560] text-white hover:bg-[#c73652]' 
                        : 'bg-[#2a2a4a] text-gray-500 cursor-not-allowed'
                    }`} 
                    onClick={(e) => pc.state !== 'available' && e.preventDefault()}
                  >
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