// app/login/page.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { cloud } from '@/lib/api';
// 👇 Import the component we created
import MfaSetup from '@/components/MfaSetup';

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  
  // 👇 State to handle the 3 steps of login
  const [step, setStep] = useState<'password' | 'mfa-setup' | 'mfa-login'>('password');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('cloud_access_token')
                || localStorage.getItem('access_token');
    if (token) {
      router.replace('/dashboard');
    }
  }, [router]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username || !password) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }

    setLoading(true);

    try {
      const res = await cloud.login(username, password);
      const body = res.data;

      // 👇 NEW: Handle MFA logic from backend
      if (body.status === 'mfa_setup_required') {
        // User has no MFA yet: give them a temp token and show the QR code
        localStorage.setItem('access_token', body.access_token);
        localStorage.setItem('cloud_access_token', body.access_token);
        setStep('mfa-setup');
        toast('Veuillez configurer votre MFA pour sécuriser votre compte.', { icon: '🔐' });
        
      } else if (body.status === 'mfa_required') {
        // User has MFA: ask for the 6-digit code
        setStep('mfa-login');
        toast.success('Mot de passe correct. Entrez votre code MFA.');
        
      } else if (body.access_token) {
        // Normal login (no MFA configured)
        localStorage.setItem('access_token', body.access_token);
        localStorage.setItem('cloud_access_token', body.access_token);
        localStorage.setItem('cloud_user', JSON.stringify(body.user));
        localStorage.setItem('username', body.user.username);
        localStorage.setItem('role', body.user.role);

        toast.success(`Bienvenue ${body.user.username}!`);
        router.replace('/dashboard');
      } else {
        toast.error(body?.error || 'Réponse invalide du serveur');
      }
    } catch (error: any) {
      console.error('❌ Login error:', error);
      const msg = error?.response?.data?.error || error?.message || 'Erreur de connexion';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await cloud.loginMfa(username, mfaCode);
      const body = res.data;

      if (body.access_token) {
        localStorage.setItem('access_token', body.access_token);
        localStorage.setItem('cloud_access_token', body.access_token);
        localStorage.setItem('cloud_user', JSON.stringify(body.user));
        localStorage.setItem('username', body.user.username);
        localStorage.setItem('role', body.user.role);

        toast.success('Connexion sécurisée réussie !');
        router.replace('/dashboard');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Code MFA invalide');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSetupSuccess = (token: string, user: any) => {
    localStorage.setItem('access_token', token);
    localStorage.setItem('cloud_access_token', token);
    localStorage.setItem('cloud_user', JSON.stringify(user));
    localStorage.setItem('username', user.username);
    localStorage.setItem('role', user.role);
    
    toast.success('MFA configuré avec succès !');
    router.replace('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center p-4">
      <div className="bg-gradient-to-br from-[#1a1a2e] to-[#0f0f23] rounded-2xl p-8 w-full max-w-md border border-[#2a2a4a]">
        
        {/* Header (Dynamic based on step) */}
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">
            {step === 'password' ? '🎮' : step === 'mfa-setup' ? '🔐' : '🛡️'}
          </div>
          <h1 className="text-2xl font-bold text-[#e94560]">
            {step === 'password' ? 'Ninety Gaming House' : step === 'mfa-setup' ? 'Configuration MFA' : 'Vérification MFA'}
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            {step === 'password' ? 'Connectez-vous pour réserver' : 'Sécurisez votre compte'}
          </p>
          {step === 'password' && (
            <span className="inline-block mt-2 text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full">
              ☁️ Cloud
            </span>
          )}
        </div>

        {/* STEP 1: Password Login */}
        {step === 'password' && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label className="block text-gray-400 text-sm font-medium mb-1">
                Nom d'utilisateur
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-[#e94560] focus:outline-none transition"
                placeholder="admin"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-gray-400 text-sm font-medium mb-1">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-[#e94560] focus:outline-none transition pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                >
                  {showPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#e94560] text-white py-3 rounded-lg font-semibold hover:bg-[#c73652] transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  Connexion...
                </span>
              ) : (
                'Se connecter'
              )}
            </button>

            <p className="text-center text-gray-400 text-sm mt-6">
              Pas encore de compte ?{' '}
              <Link href="/register" className="text-[#e94560] hover:underline">
                S'inscrire
              </Link>
            </p>
            
            <div className="mt-6 p-4 bg-[#0a0a1a] rounded-lg border border-[#1a1a2e]">
              <p className="text-xs text-gray-500 text-center">🔑 Comptes de démonstration</p>
              <div className="flex justify-center gap-4 text-xs text-gray-400 mt-1">
                <span>👤 admin</span>
                <span>🔒 admin123</span>
              </div>
            </div>
          </form>
        )}

        {/* STEP 2: MFA Login (User already has MFA) */}
        {step === 'mfa-login' && (
          <form onSubmit={handleMfaSubmit} className="space-y-4">
            <p className="text-gray-300 text-center text-sm mb-4">
              Entrez le code à 6 chiffres généré par votre application Authenticator.
            </p>
            <input
              type="text"
              maxLength={6}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-center text-white text-2xl tracking-widest focus:border-[#e94560] focus:outline-none"
              placeholder="000000"
              autoFocus
            />
            <button
              type="submit"
              disabled={loading || mfaCode.length !== 6}
              className="w-full bg-green-500 text-white py-3 rounded-lg font-semibold hover:bg-green-600 transition disabled:opacity-50"
            >
              {loading ? 'Vérification...' : 'Valider le code'}
            </button>
            <button
              type="button"
              onClick={() => setStep('password')}
              className="w-full text-gray-500 text-sm hover:text-white mt-2"
            >
              ← Retour
            </button>
          </form>
        )}

        {/* STEP 3: MFA Setup (User does NOT have MFA yet) */}
        {step === 'mfa-setup' && (
          <MfaSetup 
            username={username} 
            onSuccess={handleMfaSetupSuccess} 
          />
        )}

      </div>
    </div>
  );
}