'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { cloud } from '@/lib/api';

type Props = {
  username: string;
  isRegistering?: boolean; // If true, uses the register-verify endpoint
  onSuccess: (token: string, user: any) => void;
};

export default function MfaSetup({ username, isRegistering = false, onSuccess }: Props) {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Fetch the QR code immediately when the component loads
    const fetchSetup = async () => {
      try {
        // Note: The user MUST have a valid token in localStorage for this to work.
        // This is handled by the login/register page before showing this component.
        const res = await cloud.setupMfa(); 
        setQrCode(res.data.qr_code);
        setSecret(res.data.secret);
      } catch (e) {
        toast.error('Erreur lors de la génération du QR Code');
      }
    };
    fetchSetup();
  }, []);

  const handleVerify = async () => {
    setLoading(true);
    try {
      let res;
      if (isRegistering) {
        // After registration, we use the specific register-verify endpoint
        res = await cloud.registerVerifyMfa(username, code);
      } else {
        // If they are already logged in and just enabling MFA
        res = await cloud.verifyMfa(code);
        // verifyMfa doesn't return a new token, so we might need to handle it differently
        // but for now, we'll assume the parent handles the success.
        toast.success('MFA configuré avec succès !');
        // We'll pass the existing token back if needed, or just reload
        onSuccess(localStorage.getItem('access_token') || '', { username });
        return;
      }
      
      toast.success('MFA configuré avec succès !');
      onSuccess(res.data.access_token, res.data.user);
    } catch (e: any) {
      toast.error(e.response?.data?.error || 'Code invalide');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="text-center">
      <h2 className="text-xl font-bold text-white mb-2">🔐 Sécurisez votre compte</h2>
      <p className="text-gray-400 text-sm mb-6">
        Scannez ce QR code avec Google Authenticator ou Authy.
      </p>

      {qrCode ? (
        <img src={qrCode} alt="MFA QR Code" className="mx-auto border-4 border-white rounded-lg mb-4 w-48 h-48" />
      ) : (
        <div className="w-48 h-48 mx-auto bg-gray-800 animate-pulse rounded-lg mb-4"></div>
      )}

      {secret && (
        <p className="text-xs text-gray-500 mb-6">
          Code manuel: <span className="text-white font-mono select-all">{secret}</span>
        </p>
      )}

      <p className="text-gray-300 text-sm mb-2">Entrez le code à 6 chiffres généré</p>
      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="123456"
        maxLength={6}
        className="w-full bg-[#0a0a1a] border border-[#2a2a4a] rounded-lg px-4 py-3 text-center text-white text-xl tracking-widest mb-4 focus:border-[#e94560] focus:outline-none"
      />
      
      <button
        onClick={handleVerify}
        disabled={loading || code.length !== 6}
        className="w-full bg-green-500 text-white py-3 rounded-lg font-bold hover:bg-green-600 transition disabled:opacity-50"
      >
        {loading ? 'Vérification...' : 'Vérifier et continuer'}
      </button>
    </div>
  );
}