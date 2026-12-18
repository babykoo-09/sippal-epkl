import React from 'react';
import { useEpkl } from '../context/EpklContext';
import { RiverContourAccent } from './BotanicalSymbols';

interface LoadingScreenProps {
  message?: string;
}

export function LoadingScreen({
  message = 'Menyiapkan aplikasi & memeriksa sesi...',
}: LoadingScreenProps) {
  const { webSettings } = useEpkl();

  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[100dvh] flex flex-col items-center justify-center px-4 py-8 bg-[#F6F8F4] text-[#1A221A]"
    >
      <div className="epkl-card max-w-md w-full px-8 py-10 text-center space-y-6 epkl-reveal">
        {/* Animated Orbital Emblem */}
        <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
          <svg
            viewBox="0 0 96 96"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-24 h-24 absolute inset-0 sippal-ring-spin"
            aria-hidden="true"
          >
            <circle
              cx="48"
              cy="48"
              r="43"
              stroke="#DCE2D8"
              strokeWidth="2"
            />
            <path
              d="M48 5A43 43 0 0 1 88.5 33.5"
              stroke="#228B22"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M48 91A43 43 0 0 1 7.5 62.5"
              stroke="#4682B4"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="88.5" cy="33.5" r="2.75" fill="#CC5500" />
          </svg>

          <div className="w-16 h-16 rounded-full bg-[#F6F8F4] border border-[#DCE2D8] flex items-center justify-center shadow-xs sippal-logo-float relative z-10">
            <img
              src={webSettings.logoUrl || '/logo-smk-alfatah.png'}
              alt={`Logo ${webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}`}
              className="w-10 h-10 object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* App Title & Full Name */}
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#1A221A]">
            SIPPAL
          </h1>
          <p className="text-sm font-semibold text-[#196B19]">
            Sistem Presensi Prakerin Al-Fatah
          </p>
          <p className="text-xs text-[#4A554A]">
            {webSettings.namaSekolah || 'SMK Al-Fatah Banjarnegara'}
          </p>
        </div>

        {/* Animated Sliding Bar */}
        <div className="space-y-2.5">
          <div className="h-1.5 w-full max-w-[240px] mx-auto rounded-full bg-[#E8EDE5] overflow-hidden">
            <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-[#228B22] via-[#4682B4] to-[#228B22] sippal-bar-slide" />
          </div>
          <p className="text-xs text-[#4A554A]">{message}</p>
        </div>

        <RiverContourAccent className="w-32 h-4 mx-auto opacity-80" />
      </div>
    </div>
  );
}
