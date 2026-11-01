// frontend/lib/api.ts

import axios from 'axios';

export const CLOUD_URL = process.env.NEXT_PUBLIC_CLOUD_API_URL!;
export const LOCAL_URL = process.env.NEXT_PUBLIC_LOCAL_API_URL!;

// ─────────────── Token helper ───────────────
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('access_token') ||
    localStorage.getItem('cloud_access_token') ||
    localStorage.getItem('token')
  );
}

// ─────────────── Cloud client (public, ngrok) ───────────────
export const cloudApi = axios.create({ baseURL: CLOUD_URL });

cloudApi.interceptors.request.use((config) => {
  const t = getAuthToken();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  // Bypass ngrok's warning page
  config.headers['ngrok-skip-browser-warning'] = 'true';
  return config;
});

// ─────────────── Local client (LAN only) ───────────────
export const localApi = axios.create({ baseURL: LOCAL_URL });

localApi.interceptors.request.use((config) => {
  const t = getAuthToken();
  if (t) config.headers.Authorization = `Bearer ${t}`;
  return config;
});

// ─────────────── Cloud calls ───────────────
export const cloud = {
  // Auth
  login: (username: string, password: string) =>
    cloudApi.post('/api/auth/login', { username, password }),

  register: (data: {
    username: string;
    password: string;
    email?: string;
    full_name?: string;
    phone?: string;
    role?: string;
  }) => cloudApi.post('/api/auth/register', data),

  // MFA
  setupMfa: () => cloudApi.get('/api/auth/mfa/setup'),
  verifyMfa: (code: string) => cloudApi.post('/api/auth/mfa/verify', { code }),
  loginMfa: (username: string, code: string) => 
    cloudApi.post('/api/auth/mfa/login', { username, code }),
  registerVerifyMfa: (username: string, code: string) => 
    cloudApi.post('/api/auth/mfa/register-verify', { username, code }),

  // PCs & Reservations (Player)
  listPCs: (centerId = 'main') =>
    cloudApi.get('/api/pcs', { params: { center_id: centerId } }),

  availability: (pcId: string, start: string, end: string) =>
    cloudApi.get('/api/pcs/availability', {
      params: { pc_id: pcId, start, end },
    }),

  myReservations: () => cloudApi.get('/api/reservations/my'),

  createReservation: (pcId: string, start: string, end: string) =>
    cloudApi.post('/api/reservations/create', {
      pc_id: pcId,
      start_time: start,
      end_time: end,
    }),
    
  bookAndPay: (pcId: string, start: string, end: string) =>
    cloudApi.post('/api/reservations/book-and-pay', {
      pc_id: pcId,
      start_time: start,
      end_time: end,
    }),

  cancelReservation: (id: string) =>
    cloudApi.post(`/api/reservations/${id}/cancel`),

  // 👇 NEW: Admin Reservation Management
  adminListReservations: () => cloudApi.get('/api/admin/reservations'),
  approveReservation: (id: string) => cloudApi.post(`/api/admin/reservations/${id}/approve`),
  rejectReservation: (id: string) => cloudApi.post(`/api/admin/reservations/${id}/reject`),

  // Wallet
  getWallet: () => cloudApi.get('/api/wallet'),

  rechargeWallet: (amount: number) =>
    cloudApi.post('/api/wallet/recharge', { amount }),

  getTransactions: () => cloudApi.get('/api/wallet/transactions'),

  // Admin Users
  adminListUsers: () => cloudApi.get('/api/admin/users'),
  adminGetUser: (userId: number) => cloudApi.get(`/api/admin/users/${userId}`),
  adminTopupUser: (userId: number, amount: number) =>
    cloudApi.post(`/api/admin/users/${userId}/topup`, { amount }),

  adminAdjustWallet: (username: string, amount: number, reason: string) =>
    cloudApi.post('/api/admin/wallet/adjust', { username, amount, reason }),

  // Subscriptions
  listPlans: () => cloudApi.get('/api/plans'),
  mySubscription: () => cloudApi.get('/api/subscription/me'),
  subscribe: (planId: number) =>
    cloudApi.post('/api/subscription/subscribe', { plan_id: planId }),
  
  createTournament: (name: string, game: string, teams: string[]) => 
    cloudApi.post('/api/admin/tournaments', { name, game, teams }),
    
  getTournament: (id: string) => 
    cloudApi.get(`/api/admin/tournaments/${id}`),
  getUpcomingTournaments: () => cloudApi.get('/api/tournaments/upcoming'),
  registerTournament: (id: string, teamName: string, pcIds: string[]) => 
    cloudApi.post(`/api/tournaments/${id}/register`, { team_name: teamName, pc_ids: pcIds }),
};

// ─────────────── Local calls (admin only) ───────────────
export const local = {
  pcDetail: (pcId: string) => localApi.get(`/api/pc/${pcId}`),
  pcGames: (pcId: string) => localApi.get(`/api/pc/${pcId}/games`),
  wallet: () => localApi.get('/api/wallet'),
  topup: (amount: number) => localApi.post('/api/wallet/topup', { amount }),

  startSession: (pcId: string, userName: string) =>
    localApi.post('/api/session/start', {
      pc_id: pcId,
      user_name: userName,
    }),

  endSession: (pcId: string) => localApi.post('/api/session/end', { pc_id: pcId }),

  command: (pcId: string, command: string) =>
    localApi.post('/api/command', { pc_id: pcId, command }),

  launchGame: (pcId: string, game: any) =>
    localApi.post('/api/games/launch-installed', {
      pc_id: pcId,
      game_name: game.name,
      executable: game.executable_path,
      shortcut: game.shortcut_path,
    }),
  
  getPCs: () => localApi.get('/api/pcs'),
  
  // Map
  getMapObjects: () => localApi.get('/api/map/objects'),
  addMapObject: (data: any) => localApi.post('/api/map/objects', data),
  updateMapObjectPosition: (id: string, position: { x: number, y: number, z: number }) => 
    localApi.put(`/api/map/objects/${id}/position`, { position }),  
  updatePCPosition: (pcId: string, position: { x: number, y: number, z: number }) => 
    localApi.put(`/api/pc/${pcId}/position`, { position }),
};