import React from 'react';

interface JarvisLogoMarkProps {
  className?: string;
}

/**
 * Custom institutional emblem fusing the Instituto Federal geometric grid
 * with subtle AI neural circuit traces and glowing nodes.
 */
export const JarvisLogoMark: React.FC<JarvisLogoMarkProps> = ({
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
        <linearGradient id="jarvisGreenGrad" x1="8" y1="10" x2="36" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#16a34a" />
        </linearGradient>
        <linearGradient id="jarvisCircuitGrad" x1="22" y1="6" x2="44" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#34d399" />
        </linearGradient>
      </defs>

      {/* Subtle corner AI HUD brackets */}
      <path
        d="M5 12V7.5C5 6.12 6.12 5 7.5 5H12"
        stroke="url(#jarvisCircuitGrad)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
      <path
        d="M43 36V40.5C43 41.88 41.88 43 40.5 43H36"
        stroke="url(#jarvisCircuitGrad)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />

      {/* AI circuit traces radiating from the institutional grid */}
      <path
        d="M27.5 13H35.5L39.5 9"
        stroke="url(#jarvisCircuitGrad)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40.5" cy="8" r="2" fill="#38bdf8" />

      <path
        d="M27.5 23.5H37L41 27.5"
        stroke="url(#jarvisCircuitGrad)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="42" cy="28.5" r="2" fill="#34d399" />

      <path
        d="M13 36.5V40.5L9.5 43"
        stroke="url(#jarvisCircuitGrad)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.8"
      />

      {/* Top-left red IF institutional node */}
      <circle cx="13" cy="12.5" r="3.6" fill="#ef4444" />
      <circle cx="12" cy="11.5" r="1.1" fill="#fecaca" fillOpacity="0.8" />

      {/* Institutional IF 3x3 mosaic blocks adapted into a compact AI core */}
      {/* Row 1 */}
      <rect x="18.2" y="9.2" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" />
      <rect x="26" y="9.2" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" fillOpacity="0.9" />

      {/* Row 2 */}
      <rect x="9.8" y="17.6" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" />
      <rect x="18.2" y="17.6" width="6.4" height="6.4" rx="1.6" fill="#34d399" />

      {/* Row 3 */}
      <rect x="9.8" y="25.6" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" />
      <rect x="18.2" y="25.6" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" />
      <rect x="26" y="25.6" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" fillOpacity="0.92" />

      {/* Bottom stem */}
      <rect x="9.8" y="33.6" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" />
      <rect x="18.2" y="33.6" width="6.4" height="6.4" rx="1.6" fill="url(#jarvisGreenGrad)" />
    </svg>
  );
};
