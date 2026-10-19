// frontend/app/register/page.tsx

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { cloud } from '@/lib/api';
// 👇 Import the MFA setup component
import MfaSetup from '@/components/MfaSetup';

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // 👇 State to switch from Registration form to MFA Setup
  const [showMfaSetup, setShowMfaSetup] = useState(false);
  const [registeredUsername, setRegisteredUsername] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const { username, email, password, confirmPassword } = formData;

    if (!username || !email || !password || !confirmPassword) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    if (password.length < 6) {
      toast.error('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }

    setLoading(true);

    try {
      const res = await cloud.register({ username, email, password });
      const body = res.data;

      if (body?.access_token) {
        // 👇 Instead of redirecting directly, store the token and show the QR code
        localStorage.setItem('access_token', body.access_token);
        localStorage.setItem('cloud_access_token', body.access_token);
        
        setRegisteredUsername(username);
        setShowMfaSetup(true);
      } else {
        toast.error(body?.error || body?.message || "Erreur lors de l'inscription");
      }
    } catch (error: any) {
      console.error('Register error:', error);
      const msg =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        'Erreur de connexion au serveur';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // 👇 This function is called when the user successfully scans the QR code and enters the 6-digit code
  const handleMfaSuccess = (token: string, user: any) => {
    localStorage.setItem('access_token', token);
    localStorage.setItem('cloud_access_token', token);
    localStorage.setItem('cloud_user', JSON.stringify(user));
    localStorage.setItem('username', user.username);
    localStorage.setItem('role', user.role);
    
    toast.success('Compte sécurisé et créé avec succès !');
    router.replace('/dashboard');
  };

  return (
    <div className="min-h-screen bg-[#0a0a1a] flex items-center justify-center p-4">
      <div className="bg-gradient-to-br from-[#1a1a2e] to-[#0f0f23] rounded-2xl p-8 w-full max-w-md border border-[#2a2a4a]">
        
        {/* If MFA setup is not triggered yet, show the Registration Form */}
        {!showMfaSetup ? (
          <>
            <div className="text-center mb-8">
              <div className="text-5xl mb-3">🎮</div>
              <h1 className="text-2xl font-bold text-[#e94560]">Créer un compte</h1>
              <p className="text-gray-400 text-sm mt-1">Rejoignez Ninety Gaming House</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-gray-400 text-sm font-medium mb-1">
                  Nom d'utilisateur <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-[#e94560] focus:outline-none transition"
                  placeholder="john_doe"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm font-medium mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-[#e94560] focus:outline-none transition"
                  placeholder="john@example.com"
                  required
                />
              </div>

              <div>
                <label className="block text-gray-400 text-sm font-medium mb-1">
                  Mot de passe <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-[#e94560] focus:outline-none transition pr-12"
                    placeholder="••••••••"
                    required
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

              <div>
                <label className="block text-gray-400 text-sm font-medium mb-1">
                  Confirmer le mot de passe <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:border-[#e94560] focus:outline-none transition"
                  placeholder="••••••••"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#e94560] text-white py-3 rounded-lg font-semibold hover:bg-[#c73652] transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                    Inscription...
                  </span>
                ) : (
                  "S'inscrire"
                )}
              </button>
            </form>

            <p className="text-center text-gray-400 text-sm mt-6">
              Déjà un compte ?{' '}
              <Link href="/login" className="text-[#e94560] hover:underline">
                Se connecter
              </Link>
            </p>
          </>
        ) : (
          /* 👇 If registration succeeded, show the QR Code component */
          <MfaSetup 
            username={registeredUsername} 
            isRegistering={true} 
            onSuccess={handleMfaSuccess} 
          />
        )}
      </div>
    </div>
  );
}