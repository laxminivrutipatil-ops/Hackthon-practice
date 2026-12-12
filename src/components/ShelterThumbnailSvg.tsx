import React from 'react';

export const ShelterThumbnailSvg: React.FC<{ className?: string }> = ({
  className = 'w-28 h-20',
}) => {
  return (
    <svg
      viewBox="0 0 160 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Relief shelter building illustration"
    >
      {/* Sky */}
      <rect width="160" height="112" rx="10" fill="#DBEAFE" />
      <path d="M0 78H160V112H0V78Z" fill="#CBD5E1" />
      {/* Distant Trees */}
      <circle cx="18" cy="72" r="14" fill="#4ADE80" />
      <circle cx="142" cy="70" r="16" fill="#22C55E" />
      {/* Main Relief Building */}
      <rect x="26" y="42" width="108" height="44" rx="2" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.5" />
      {/* Roof */}
      <path d="M20 44L80 20L140 44H20Z" fill="#1E3A8A" />
      <rect x="64" y="34" width="32" height="52" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
      {/* Windows */}
      <rect x="34" y="52" width="10" height="12" rx="1" fill="#60A5FA" />
      <rect x="48" y="52" width="10" height="12" rx="1" fill="#60A5FA" />
      <rect x="102" y="52" width="10" height="12" rx="1" fill="#60A5FA" />
      <rect x="116" y="52" width="10" height="12" rx="1" fill="#60A5FA" />
      {/* Door & Canopy */}
      <rect x="74" y="64" width="12" height="22" rx="1" fill="#1E40AF" />
      <rect x="68" y="58" width="24" height="5" rx="1" fill="#DC2626" />
      {/* Relief Cross Emblem */}
      <circle cx="80" cy="46" r="7" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.2" />
      <path d="M80 42V50M76 46H84" stroke="#1D4ED8" strokeWidth="2" strokeLinecap="round" />
      {/* Walkway */}
      <path d="M70 86L62 112H98L90 86H70Z" fill="#94A3B8" />
    </svg>
  );
};
