import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface PinLockScreenProps {
  namaUsaha: string;
  expectedPin: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  namaUsaha,
  expectedPin,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin.trim() === expectedPin.trim()) {
      setError('');
      onUnlock();
    } else {
      setError('Kode PIN tidak sesuai. Silakan coba lagi.');
      setPin('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-4">
            <BrandLogo size="lg" alt={`Logo ${namaUsaha}`} className="ring-indigo-100 shadow-md" />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-slate-200 text-indigo-600 flex items-center justify-center shadow-sm">
              <Lock className="w-3 h-3" />
            </span>
          </div>
          <h1 className="text-lg font-bold text-slate-900">{namaUsaha}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Masukkan kode PIN keamanan untuk membuka sistem.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="pin-unlock-input" className="block text-xs font-medium text-slate-700 mb-1.5">
              Kode PIN (4-6 Digit)
            </label>
            <input
              id="pin-unlock-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              autoFocus
              value={pin}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ''));
                if (error) setError('');
              }}
              placeholder="••••"
              className="w-full px-4 py-2.5 text-center text-lg tracking-[0.5em] font-mono-tabular bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
            {error && <p className="mt-1.5 text-xs text-rose-600 font-medium">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Buka Aplikasi
          </button>
        </form>
      </div>
    </div>
  );
};
