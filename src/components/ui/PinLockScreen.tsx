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
    <div className="min-h-screen ios-canvas flex items-center justify-center p-4">
      <div className="w-full max-w-sm ios-glass-popover rounded-[28px] p-6 sm:p-8">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="relative mb-4">
            <BrandLogo size="lg" alt={`Logo ${namaUsaha}`} className="ring-black/10 shadow-lg" />
            <span className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-gradient-to-br from-[#0A84FF] to-[#5856D6] text-white flex items-center justify-center shadow-md ring-2 ring-white">
              <Lock className="w-3.5 h-3.5" />
            </span>
          </div>
          <h1 className="text-xl font-bold text-[#1C1C1E]">{namaUsaha}</h1>
          <p className="text-sm text-[#636366] mt-1">
            Masukkan kode PIN keamanan untuk membuka sistem.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="pin-unlock-input" className="block text-xs font-semibold text-[#3A3A3C] mb-1.5 text-center">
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
              className="w-full px-4 py-3 text-center text-xl tracking-[0.55em] font-mono-tabular ios-input"
            />
            {error && <p className="mt-2 text-xs text-[#D70015] font-semibold text-center">{error}</p>}
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#0062D6] to-[#5856D6] rounded-full shadow-[0_4px_14px_rgba(0,98,214,0.3)] hover:opacity-95 ios-btn-press"
          >
            <ShieldCheck className="w-4 h-4" />
            Buka Aplikasi
          </button>
        </form>
      </div>
    </div>
  );
};
