// app/pc/[id]/page.tsx

'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Link from 'next/link';
import type { PC, Game } from '@/lib/types';
import { cloud, cloudApi } from '@/lib/api';
import React from 'react';

type CloudUser = {
  id: number;
  username: string;
  email: string | null;
  role: string;
  wallet_balance: number;
};

export default function PCDetail({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();

  const { id: pcId } = React.use(params);

  const [pc, setPC] = useState<PC | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionTime, setSessionTime] = useState('00:00');
  const [sessionCost, setSessionCost] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [refreshingGames, setRefreshingGames] = useState(false);

  const [users, setUsers] = useState<CloudUser[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');

  const [prevDeviceState, setPrevDeviceState] = useState<{
    has_keyboard: boolean;
    has_mouse: boolean;
  } | null>(null);

  // 👇 State for Reservations
  const [reservations, setReservations] = useState<any[]>([]);
  const [pendingReservations, setPendingReservations] = useState<any[]>([]);

  const timerInterval = useRef<NodeJS.Timeout | null>(null);
  const refreshInterval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!pcId || pcId === 'undefined') {
      toast.error('ID du PC invalide');
      router.push('/dashboard');
      return;
    }

    const localToken = localStorage.getItem('access_token');
    if (!localToken) {
      router.push('/login');
      return;
    }

    const cloud_user_json = JSON.parse(localStorage.getItem('cloud_user') || '{}');
    if (cloud_user_json.username !== 'admin') {
      toast.error('Accès non autorisé.');
      router.push('/dashboard');
      return;
    }

    setIsAdmin(true);

    fetchPCData();
    fetchGames();
    loadUsers();
    fetchAllReservations();

    refreshInterval.current = setInterval(() => {
      fetchPCData();
      fetchGamesSilently();
      fetchAllReservations();
    }, 5000);

    return () => {
      if (refreshInterval.current) clearInterval(refreshInterval.current);
      if (timerInterval.current) clearInterval(timerInterval.current);
    };
  }, [pcId]);

  const loadUsers = async () => {
    try {
      const res = await cloud.adminListUsers();
      const playerUsers = (res.data.users || []).filter((u: CloudUser) => u.role === 'player');
      setUsers(playerUsers);
      if (playerUsers.length > 0 && !selectedUserId) {
        setSelectedUserId(playerUsers[0].id.toString());
      }
    } catch (e: any) {
      toast.error('Impossible de charger la liste des joueurs');
    }
  };

  useEffect(() => {
    if (selectedUserId) {
      const user = users.find(u => u.id === parseInt(selectedUserId));
      if (user) setWalletBalance(user.wallet_balance);
    }
  }, [selectedUserId, users]);

  const fetchAllReservations = async () => {
    try {
      const historyRes = await cloudApi.get(`/api/reservations/pc/${pcId}`);
      const validHistory = (historyRes.data.reservations || []).filter((r: any) => r.status === 'accepted');
      setReservations(validHistory);

      const pendingRes = await cloudApi.get('/api/admin/reservations');
      const pcPending = (pendingRes.data.reservations || []).filter(
        (r: any) => r.pc_id === pcId && r.status === 'pending'
      );
      setPendingReservations(pcPending);
    } catch (e) {
      console.error('Failed to load reservations', e);
    }
  };

  const handleReservationAction = async (id: string, action: 'approve' | 'reject') => {
    try {
      await cloudApi.post(`/api/admin/reservations/${id}/${action}`);
      toast.success(`Réservation ${action === 'approve' ? 'acceptée' : 'rejetée'}`);
      fetchAllReservations();
    } catch (error) {
      toast.error('Erreur lors de l\'action');
    }
  };

  const fetchPCData = async () => {
    if (!pcId) return;

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/pc/${pcId}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.status === 401) {
        localStorage.clear();
        router.push('/login');
        return;
      }

      const data = await response.json();

      if (prevDeviceState) {
        if (prevDeviceState.has_keyboard && data.has_keyboard === false) toast.error('🚨 Clavier débranché !');
        if (!prevDeviceState.has_keyboard && data.has_keyboard === true) toast.success('✅ Clavier reconnecté');
        if (prevDeviceState.has_mouse && data.has_mouse === false) toast.error('🚨 Souris débranchée !');
        if (!prevDeviceState.has_mouse && data.has_mouse === true) toast.success('✅ Souris reconnectée');
      }

      setPrevDeviceState({
        has_keyboard: data.has_keyboard ?? true,
        has_mouse: data.has_mouse ?? true,
      });

      setPC(data);

      // Timer Logic
      if (data.in_session && data.session) {
        let timeString = data.session.start_time;
        if (!timeString.endsWith('Z')) timeString += 'Z';
        const start = new Date(timeString).getTime();
        const now = new Date().getTime();
        const diff = Math.max(0, Math.floor((now - start) / 1000)); 

        const formatTime = (seconds: number) => {
          const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
          const secs = String(seconds % 60).padStart(2, '0');
          return `${mins}:${secs}`;
        };

        if (data.state === 'offline') {
          if (timerInterval.current) {
            clearInterval(timerInterval.current);
            timerInterval.current = null;
          }
          setSessionTime(formatTime(diff));
          setSessionCost((diff / 60) * (data.session.price_per_minute || 0.10));
          return; 
        }

        if (!timerInterval.current) {
          setSessionTime(formatTime(diff));
          setSessionCost((diff / 60) * (data.session.price_per_minute || 0.10));

          timerInterval.current = setInterval(() => {
            const currentNow = new Date().getTime();
            const currentDiff = Math.max(0, Math.floor((currentNow - start) / 1000));
            setSessionTime(formatTime(currentDiff));
            setSessionCost((currentDiff / 60) * (data.session.price_per_minute || 0.10));
          }, 1000);
        }
      } else {
        if (timerInterval.current) {
          clearInterval(timerInterval.current);
          timerInterval.current = null;
        }
        setSessionTime('00:00');
        setSessionCost(0);
      }
    } catch (error) {
      console.error('Failed to fetch PC:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchGames = async () => {
    if (!pcId) return;
    setRefreshingGames(true);
    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/pc/${pcId}/games`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.status === 'ok') {
        setGames((data.games || []).map((g: any) => ({
          ...g, executable_path: g.executable_path || g.executable || '', shortcut_path: g.shortcut_path || g.shortcut || ''
        })));
      }
    } catch (error) { console.error(error); } finally { setRefreshingGames(false); }
  };

  const fetchGamesSilently = async () => {
    if (!pcId) return;
    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/pc/${pcId}/games`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await response.json();
      if (data.status === 'ok') {
        setGames((data.games || []).map((g: any) => ({
          ...g, executable_path: g.executable_path || g.executable || '', shortcut_path: g.shortcut_path || g.shortcut || ''
        })));
      }
    } catch {}
  };

  const handleStartSession = async () => {
    const user = users.find(u => u.id === parseInt(selectedUserId));
    if (!user) { toast.error('Veuillez sélectionner un joueur'); return; }
    if (user.wallet_balance <= 0) { toast.error(`Solde insuffisant pour ${user.username}`); return; }

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/session/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ pc_id: pcId, user_name: user.username }),
      });

      const data = await response.json();
      if (data.status === 'ok') {
        toast.success(`Session démarrée pour ${user.username}`);
        fetchPCData();
      } else { toast.error(data.message || 'Erreur'); }
    } catch (error) { toast.error('Erreur lors du démarrage'); }
  };

  const handleEndSession = async () => {
    if (!confirm('Terminer la session ?')) return;
    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/session/end`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ pc_id: pcId }),
      });

      const data = await response.json();
      if (data.status === 'ok') {
        toast.success(`Session terminée - ${data.session.duration_minutes}m, ${data.session.cost.toFixed(2)}dt`);
        fetchPCData();
        loadUsers();
      } else { toast.error(data.message || 'Erreur'); }
    } catch (error) { toast.error('Erreur lors de la fin'); }
  };

  const handleCommand = async (command: string) => {
    if (command === 'SHUTDOWN' && !confirm('⚠️ Éteindre ce PC ?')) return;
    if (command === 'RESTART' && !confirm('⚠️ Redémarrer ce PC ?')) return;

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ pc_id: pcId, command: command }),
      });

      const data = await response.json();
      if (data.status === 'ok') toast.success(`Commande "${command}" envoyée`);
      else toast.error(data.message || 'Erreur');
    } catch (error) { toast.error('Erreur'); }
  };

  const handleUnlock = async () => {
    if (!confirm('Déverrouiller ce PC ?')) return;
    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ pc_id: pcId, command: 'UNLOCK' }),
      });

      const data = await response.json();
      if (data.status === 'ok') {
        toast.success('Commande de déverrouillage envoyée');
        setTimeout(fetchPCData, 1500);
      } else toast.error(data.message || 'Erreur');
    } catch (error) { toast.error('Erreur'); }
  };

  const handleLaunchGame = async (game: Game) => {
    const executablePath = game.executable_path;
    if (!executablePath || executablePath === 'NO_PATH') { toast.error(`Chemin manquant`); return; }
    if (!confirm(`Lancer "${game.name}" ?`)) return;

    try {
      const token = localStorage.getItem('access_token');
      const apiUrl = process.env.NEXT_PUBLIC_LOCAL_API_URL || 'http://localhost:8003';
      const response = await fetch(`${apiUrl}/api/games/launch-installed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ pc_id: pcId, game_name: game.name, executable: executablePath, shortcut: game.shortcut_path || '' }),
      });

      const data = await response.json();
      if (data.status === 'ok') { toast.success(`Lancement de ${game.name}`); setTimeout(fetchGames, 3000); }
      else toast.error(data.message || 'Erreur');
    } catch (error) { toast.error('Erreur'); }
  };

  const getGameIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes('cs') || n.includes('counter')) return '🎯';
    if (n.includes('valo')) return '🔫';
    if (n.includes('fifa')) return '⚽';
    if (n.includes('lol') || n.includes('league')) return '🏆';
    return '🎮';
  };

  if (loading || !pc) return <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center text-white">Chargement...</div>;

  const isOnline = pc.online;
  const isInSession = pc.in_session;
  const isPaused = (pc as any).state === 'offline' && isInSession; 
  
  // 👇 RESTORED: Device status helpers
  const hasKeyboard = (pc as any).has_keyboard ?? true;
  const hasMouse = (pc as any).has_mouse ?? true;
  const deviceMissing = !hasKeyboard || !hasMouse;

  return (
    <div className="min-h-screen bg-[#0a0a1a] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#1a1a2e] to-[#16213e] rounded-2xl p-6 mb-6 border border-[#2a2a4a]">
          <div className="flex flex-wrap justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/dashboard" className="p-2 hover:bg-[#2a2a4a] rounded-lg transition">← Retour</Link>
              <div>
                <h1 className="text-2xl font-bold">🖥️ <span className="text-white">{pc.hostname || 'Inconnu'}</span></h1>
                <div className="flex gap-4 mt-1 text-sm">
                  <span className={isOnline ? 'text-green-400' : 'text-red-400'}>● {isOnline ? 'En ligne' : 'Hors ligne'}</span>
                  {isInSession && <span className="text-yellow-400">🟡 En session</span>}
                  <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full text-xs">🔐 ADMIN</span>
                  
                  {/* 👇 RESTORED: Device alert badge */}
                  {deviceMissing && (
                    <span className="bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full text-xs animate-pulse">
                      🚨 Périphérique manquant
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex gap-4 text-sm">
              <div><span className="text-gray-500">Jeux: </span><span className="text-white font-bold">{games.length}</span></div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Info Grid */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <h2 className="text-lg font-semibold text-[#e94560] mb-4">📊 Informations PC</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">Hostname</div><div className="text-sm text-white font-bold">{pc.hostname || '-'}</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">MAC</div><div className="text-sm text-white font-mono">{pc.mac_address || '-'}</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">IP</div><div className="text-sm text-white">{pc.ip_address || '-'}</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">🎮 Jeu</div><div className="text-sm text-[#e94560] font-bold">{pc.game || 'Aucun jeu'}</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">👤 Joueur</div><div className="text-sm text-white">{isInSession && pc.session ? pc.session.user : 'Pas de session'}</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">⏱️ Session</div><div className="text-sm text-blue-400 font-bold">{sessionTime}</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">💻 CPU</div><div className="text-sm text-white">{pc.cpu}%</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">🧠 RAM</div><div className="text-sm text-white">{pc.ram}%</div></div>
                <div className="bg-[#0f0f23] p-3 rounded-lg"><div className="text-xs text-gray-500 uppercase">🎮 GPU</div><div className="text-sm text-white">{pc.gpu}%</div></div>
              </div>
            </div>

            {/* 👇 RESTORED: Hardware */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <h2 className="text-lg font-semibold text-[#e94560] mb-4">🖥️ Matériel</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="bg-[#0f0f23] p-3 rounded-lg">
                  <div className="text-xs text-gray-500 uppercase">Modèle CPU</div>
                  <div className="text-sm text-white truncate">{pc.hardware?.cpu || '-'}</div>
                </div>
                <div className="bg-[#0f0f23] p-3 rounded-lg">
                  <div className="text-xs text-gray-500 uppercase">Modèle GPU</div>
                  <div className="text-sm text-white truncate">{pc.hardware?.gpu || '-'}</div>
                </div>
                <div className="bg-[#0f0f23] p-3 rounded-lg">
                  <div className="text-xs text-gray-500 uppercase">RAM</div>
                  <div className="text-sm text-white">{pc.hardware?.ram || '-'}</div>
                </div>
              </div>
            </div>

            {/* 👇 RESTORED: Périphériques */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <h2 className="text-lg font-semibold text-[#e94560] mb-4">🖱️ Périphériques</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Keyboard */}
                <div className={`p-4 rounded-lg border-2 transition ${hasKeyboard ? 'bg-green-500/5 border-green-500/40' : 'bg-red-500/10 border-red-500/50 animate-pulse'}`}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-xs text-gray-500 uppercase">⌨️ Clavier</div>
                      <div className={`text-lg font-bold ${hasKeyboard ? 'text-green-400' : 'text-red-400'}`}>
                        {hasKeyboard ? 'Connecté' : 'Débranché !'}
                      </div>
                    </div>
                    <div className="text-3xl">{hasKeyboard ? '✅' : '⚠️'}</div>
                  </div>
                  <div className="text-xs text-gray-500 mt-2">
                    {(pc as any).keyboard_count !== undefined ? `${(pc as any).keyboard_count} clavier(s) détecté(s)` : 'En attente de données…'}
                  </div>
                </div>

                {/* Mouse */}
                <div className={`p-4 rounded-lg border-2 transition ${hasMouse ? 'bg-green-500/5 border-green-500/40' : 'bg-red-500/10 border-red-500/50 animate-pulse'}`}>
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="text-xs text-gray-500 uppercase">🖱️ Souris</div>
                      <div className={`text-lg font-bold ${hasMouse ? 'text-green-400' : 'text-red-400'}`}>
                        {hasMouse ? 'Connectée' : 'Débranchée !'}
                      </div>
                    </div>
                    <div className="text-3xl">{hasMouse ? '✅' : '⚠️'}</div>
                  </div>
                  <div className="text-xs text-gray-500 mt-2">
                    {(pc as any).mouse_count !== undefined ? `${(pc as any).mouse_count} souris détectée(s)` : 'En attente de données…'}
                  </div>
                </div>
              </div>

              {/* Anti-theft warning */}
              {deviceMissing && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/40 rounded-lg">
                  <div className="flex items-start gap-2">
                    <span className="text-xl">🚨</span>
                    <div>
                      <div className="text-red-400 font-bold text-sm">Alerte anti-vol</div>
                      <div className="text-xs text-gray-300 mt-1">
                        {!hasKeyboard && !hasMouse && <>Le clavier ET la souris ont été débranchés.</>}
                        {!hasKeyboard && hasMouse && <>Le clavier a été débranché.</>}
                        {hasKeyboard && !hasMouse && <>La souris a été débranchée.</>}
                        {' '}Le joueur a peut-être tenté de voler le matériel.
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Games */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-[#e94560]">🎮 Jeux installés</h2>
                <button onClick={fetchGames} disabled={refreshingGames} className="p-2 hover:bg-[#2a2a4a] rounded-lg transition disabled:opacity-50">{refreshingGames ? '⏳' : '🔄'}</button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[300px] overflow-y-auto pr-2">
                {games.map((game, index) => (
                  <div key={index} onClick={() => handleLaunchGame(game)} className="bg-[#0f0f23] rounded-xl p-4 text-center cursor-pointer hover:border-[#e94560] border-2 border-[#2a2a4a]">
                    <div className="text-3xl mb-1">{getGameIcon(game.name)}</div>
                    <div className="text-sm font-semibold text-white truncate">{game.name}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            
            {/* PENDING RESERVATIONS APPROVAL WIDGET */}
            {pendingReservations.length > 0 && (
              <div className="bg-yellow-500/10 rounded-xl p-6 border border-yellow-500/50 shadow-[0_0_15px_rgba(234,179,8,0.2)]">
                <h2 className="text-lg font-bold text-yellow-400 mb-4 flex items-center gap-2">
                  ⚠️ Demandes en attente ({pendingReservations.length})
                </h2>
                <div className="space-y-3">
                  {pendingReservations.map((r) => (
                    <div key={r.id} className="bg-[#0f0f23] p-3 rounded-lg border border-[#2a2a4a]">
                      <div className="text-sm text-white font-bold flex justify-between">
                        <span>👤 {r.user_name}</span>
                        <span className="text-xs text-gray-500">{r.email}</span>
                      </div>
                      <div className="text-xs text-gray-400 mb-2 mt-1">
                        {new Date(r.start_time).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                        {' → '}
                        {new Date(r.end_time).toLocaleTimeString('fr-FR', { timeStyle: 'short' })}
                      </div>
                      <div className="flex gap-2 mt-2">
                        <button onClick={() => handleReservationAction(r.id, 'reject')} className="flex-1 py-1.5 bg-red-500/20 text-red-400 rounded hover:bg-red-500/30 text-xs font-bold">❌ Rejeter</button>
                        <button onClick={() => handleReservationAction(r.id, 'approve')} className="flex-1 py-1.5 bg-green-500 text-white rounded hover:bg-green-600 text-xs font-bold">✅ Accepter</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Session Controls */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <h2 className="text-lg font-semibold text-[#e94560] mb-4">🎮 Session</h2>
              {isInSession ? (
                <>
                  <div className={`bg-[#0f0f23] rounded-lg p-4 mb-4 border-l-2 ${isPaused ? 'border-red-500' : 'border-yellow-500'}`}>
                    {isPaused && (
                      <div className="text-red-400 text-sm font-bold mb-3 animate-pulse flex items-center gap-2">
                        <span>⚠️</span> Connexion perdue - Session en pause
                      </div>
                    )}
                    <div className="flex justify-between text-sm mt-1"><span className="text-gray-500">👤 Joueur</span><span className="text-white">{pc.session?.user || 'Inconnu'}</span></div>
                    <div className="flex justify-between text-sm mt-1"><span className="text-gray-500">⏱️ Temps écoulé</span><span className="text-blue-400 font-bold">{sessionTime}</span></div>
                    <div className="flex justify-between text-sm mt-1"><span className="text-gray-500">💵 Coût</span><span className="text-yellow-400 font-bold">{sessionCost.toFixed(2)}dt</span></div>
                  </div>
                  <button onClick={handleEndSession} className="w-full bg-red-500 text-white py-2 rounded-lg hover:bg-red-600 transition font-semibold">⏹ Terminer la session</button>
                </>
              ) : (
                <>
                  <div className="bg-[#0f0f23] rounded-lg p-4 mb-4 text-center">
                    <div className="text-yellow-400 text-sm font-semibold">💰 0.10dt / minute</div>
                  </div>
                  <div className="mb-4">
                    <label className="block text-xs text-gray-400 mb-1">Sélectionner le joueur</label>
                    <select value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)} className="w-full bg-[#0f0f23] border border-[#2a2a4a] rounded-lg px-4 py-2 text-white">
                      <option value="">-- Choisir un joueur --</option>
                      {users.map((u) => <option key={u.id} value={u.id}>{u.username} — {u.wallet_balance.toFixed(2)} TND</option>)}
                    </select>
                  </div>
                  <button onClick={handleStartSession} disabled={!selectedUserId} className="w-full bg-green-500 text-white py-2 rounded-lg hover:bg-green-600 transition font-semibold disabled:opacity-50">▶ Démarrer la session</button>
                </>
              )}
            </div>

            {/* Reservations History */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <h2 className="text-lg font-semibold text-[#e94560] mb-4">📅 Historique</h2>
              {reservations.length === 0 ? (
                <div className="text-sm text-gray-500 text-center py-4">Aucune réservation</div>
              ) : (
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                  {reservations.map((r) => {
                    const isUpcoming = new Date(r.start_time) > new Date();
                    return (
                      <div key={r.id} className={`p-3 rounded-lg border text-sm ${isUpcoming ? 'border-green-500/30 bg-green-500/5' : 'border-gray-600/30 bg-gray-800/20 opacity-60'}`}>
                        <div className="flex justify-between font-bold">
                          <span className={isUpcoming ? 'text-green-400' : 'text-gray-400'}>{isUpcoming ? '🟢 À venir' : '⚪ Passée'}</span>
                          <span className="text-white">{r.user_name}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-1">
                          {new Date(r.start_time).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} → {new Date(r.end_time).toLocaleTimeString('fr-FR', { timeStyle: 'short' })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Remote Controls */}
            <div className="bg-[#1a1a2e] rounded-xl p-6 border border-[#2a2a4a]">
              <h2 className="text-lg font-semibold text-[#e94560] mb-4">🔧 Contrôles Admin</h2>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={handleUnlock} className="w-full mb-4 bg-gradient-to-r from-green-500 to-emerald-500 text-white py-3 rounded-lg font-bold">🔓 Déverrouiller</button>
                <button onClick={() => handleCommand('LOCK')} className="bg-yellow-500 text-black py-2 rounded-lg font-semibold">🔒 Verrouiller</button>
                <button onClick={() => handleCommand('RESTART')} className="bg-blue-500 text-white py-2 rounded-lg font-semibold">🔄 Redémarrer</button>
                <button onClick={() => handleCommand('SHUTDOWN')} className="bg-red-500 text-white py-2 rounded-lg font-semibold col-span-2">⏻ Éteindre</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}