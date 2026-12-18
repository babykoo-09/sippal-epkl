import React from 'react';

/**
 * Símbolos Ambientais Brasileiros — Organic Botanical & River Contour Motifs
 * Verde Floresta (#228B22), Azul Rio (#4682B4), Marrom Terra (#8B4513).
 */
export function BotanicalLeafDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-4 ${className}`} aria-hidden="true">
      <div className="h-px flex-1 bg-[#DCE2D8]" />
      <svg
        width="36"
        height="18"
        viewBox="0 0 36 18"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <path
          d="M18 16C18 10 13 4 5 3C6 10 11 15 18 16Z"
          fill="#228B22"
          fillOpacity="0.18"
          stroke="#228B22"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M18 16C18 10 23 4 31 3C30 10 25 15 18 16Z"
          fill="#4682B4"
          fillOpacity="0.16"
          stroke="#228B22"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M18 16V4"
          stroke="#8B4513"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
      </svg>
      <div className="h-px flex-1 bg-[#DCE2D8]" />
    </div>
  );
}

export function RiverContourAccent({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2 12C24 4 46 18 70 10C94 2 118 16 142 9C156 5 168 8 178 12"
        stroke="#4682B4"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.72"
      />
      <path
        d="M8 16C34 10 56 19 82 14C108 9 132 18 172 15"
        stroke="#228B22"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeOpacity="0.45"
      />
    </svg>
  );
}
