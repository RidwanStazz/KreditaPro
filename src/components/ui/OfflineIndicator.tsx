import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[68px] lg:bottom-4 left-3 sm:left-4 z-40 no-print flex items-center gap-2 rounded-full bg-[#1C1C1E]/90 backdrop-blur-xl px-3.5 py-2 text-xs font-semibold text-white shadow-xl max-w-[calc(100vw-1.5rem)]"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FF9F0A] shrink-0" />
      <span>Mode Offline — Menggunakan data tersimpan lokal.</span>
    </div>
  );
};
