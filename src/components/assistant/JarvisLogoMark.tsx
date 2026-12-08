import React from 'react';

interface EduLogoMarkProps {
  className?: string;
}

/**
 * Custom institutional emblem fusing the IFCE Iventus crimson + green "iV"
 * brand mark with subtle AI neural circuit traces.
 */
export const EduLogoMark: React.FC<EduLogoMarkProps> = ({
  className = 'w-7 h-7',
}) => {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="eduGreenGrad" x1="8" y1="12" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#2f9e41" />
        </linearGradient>
        <linearGradient id="eduCircuitGrad" x1="22" y1="6" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>

      {/* Subtle corner AI HUD brackets */}
      <path
        d="M5 12V7.5C5 6.12 6.12 5 7.5 5H12"
        stroke="url(#eduCircuitGrad)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <path
        d="M43 36V40.5C43 41.88 41.88 43 40.5 43H36"
        stroke="url(#eduCircuitGrad)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />

      {/* AI neural circuit traces */}
      <path
        d="M32 13H37.5L41 9.5"
        stroke="url(#eduCircuitGrad)"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="8.5" r="1.9" fill="#38bdf8" />

      <path
        d="M12.5 39.5V42L9.5 44"
        stroke="url(#eduCircuitGrad)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.75"
      />

      {/* Top-left crimson circle matching official IFCE Iventus brand logo */}
      <circle cx="13" cy="11.5" r="3.8" fill="#e11d48" />

      {/* 3 green rounded squares forming the "i" stem */}
      <rect x="9.6" y="17.2" width="6.8" height="6.8" rx="1.3" fill="url(#eduGreenGrad)" />
      <rect x="9.6" y="25.4" width="6.8" height="6.8" rx="1.3" fill="url(#eduGreenGrad)" />
      <rect x="9.6" y="33.6" width="6.8" height="6.8" rx="1.3" fill="url(#eduGreenGrad)" />

      {/* Split-serif stylized green "V" */}
      <path
        d="M19.5 20.5H28.8V25.2H26.4L29.6 33.4L32.8 25.2H30.4V20.5H39.7V25.2H37.8L32.4 40.4H26.8L21.4 25.2H19.5V20.5Z"
        fill="url(#eduGreenGrad)"
      />
    </svg>
  );
};

export const JarvisLogoMark = EduLogoMark;
