import React, { useId } from 'react';
import { BadgeEmblemType, BadgeShape } from '../../utils/gamification';

interface RankBadgeEmblemProps {
  shape: BadgeShape;
  emblemType: BadgeEmblemType;
  rank: number; // 1..8
  unlocked: boolean;
  size?: 'xxs' | 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

interface RankPalette {
  rimLight: string;
  rimMid: string;
  rimDark: string;
  faceTop: string;
  faceBottom: string;
  stroke: string;
  symbolHighlight: string;
  symbolMid: string;
  symbolShadow: string;
  starFill: string;
  accentGlow?: string;
}

function getRankPalette(rank: number, unlocked: boolean): RankPalette {
  if (!unlocked) {
    return {
      rimLight: '#4b5563',
      rimMid: '#2d3440',
      rimDark: '#161a22',
      faceTop: '#242933',
      faceBottom: '#13161c',
      stroke: '#374151',
      symbolHighlight: '#6b7280',
      symbolMid: '#4b5563',
      symbolShadow: '#1f2937',
      starFill: '#4b5563',
    };
  }

  switch (rank) {
    case 1:
      return {
        rimLight: '#f3ad73',
        rimMid: '#b4622b',
        rimDark: '#5d2b0d',
        faceTop: '#8f471d',
        faceBottom: '#3e1c09',
        stroke: '#f6ba86',
        symbolHighlight: '#ffd8b0',
        symbolMid: '#cf793f',
        symbolShadow: '#5b280b',
        starFill: '#fb923c',
      };
    case 2:
      return {
        rimLight: '#fbc28d',
        rimMid: '#c97133',
        rimDark: '#6b310d',
        faceTop: '#a35121',
        faceBottom: '#49210a',
        stroke: '#ffd0a1',
        symbolHighlight: '#ffe2c2',
        symbolMid: '#de8545',
        symbolShadow: '#642c0c',
        starFill: '#fdba74',
      };
    case 3:
      return {
        rimLight: '#f8fafc',
        rimMid: '#94a3b8',
        rimDark: '#334155',
        faceTop: '#64748b',
        faceBottom: '#1e293b',
        stroke: '#ffffff',
        symbolHighlight: '#ffffff',
        symbolMid: '#cbd5e1',
        symbolShadow: '#334155',
        starFill: '#f8fafc',
        accentGlow: '#ef4444',
      };
    case 4:
      return {
        rimLight: '#cffafe',
        rimMid: '#38bdf8',
        rimDark: '#0c4a6e',
        faceTop: '#0369a1',
        faceBottom: '#082f49',
        stroke: '#e0f2fe',
        symbolHighlight: '#f0f9ff',
        symbolMid: '#7dd3fc',
        symbolShadow: '#075985',
        starFill: '#7dd3fc',
        accentGlow: '#22d3ee',
      };
    case 5:
      return {
        rimLight: '#fef08a',
        rimMid: '#eab308',
        rimDark: '#854d0e',
        faceTop: '#ca8a04',
        faceBottom: '#422006',
        stroke: '#fef9c3',
        symbolHighlight: '#fef9c3',
        symbolMid: '#facc15',
        symbolShadow: '#713f12',
        starFill: '#fde047',
        accentGlow: '#f59e0b',
      };
    case 6:
      return {
        rimLight: '#a7f3d0',
        rimMid: '#10b981',
        rimDark: '#064e3b',
        faceTop: '#047857',
        faceBottom: '#022c22',
        stroke: '#d1fae5',
        symbolHighlight: '#fef3c7',
        symbolMid: '#34d399',
        symbolShadow: '#065f46',
        starFill: '#fde68a',
        accentGlow: '#34d399',
      };
    case 7:
      return {
        rimLight: '#dbeafe',
        rimMid: '#3b82f6',
        rimDark: '#1e3a8a',
        faceTop: '#1d4ed8',
        faceBottom: '#0f172a',
        stroke: '#eff6ff',
        symbolHighlight: '#eff6ff',
        symbolMid: '#93c5fd',
        symbolShadow: '#1e40af',
        starFill: '#bfdbfe',
        accentGlow: '#60a5fa',
      };
    default:
      return {
        rimLight: '#fde68a',
        rimMid: '#a855f7',
        rimDark: '#4c1d95',
        faceTop: '#7e22ce',
        faceBottom: '#1e1b4b',
        stroke: '#fef3c7',
        symbolHighlight: '#fef08a',
        symbolMid: '#d8b4fe',
        symbolShadow: '#581c87',
        starFill: '#fde047',
        accentGlow: '#f472b6',
      };
  }
}

const SIZE_CLASSES: Record<NonNullable<RankBadgeEmblemProps['size']>, string> = {
  xxs: 'w-6 h-6',
  xs: 'w-8 h-8',
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  lg: 'w-16 h-16',
};

export const RankBadgeEmblem: React.FC<RankBadgeEmblemProps> = ({
  shape,
  emblemType,
  rank,
  unlocked,
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const palette = getRankPalette(rank, unlocked);
  const clampedStars = Math.max(1, Math.min(8, rank));

  const renderStars = () => {
    const spacing = clampedStars >= 7 ? 7.8 : clampedStars >= 5 ? 9.2 : 11.2;
    const starSize = clampedStars >= 7 ? 2.6 : clampedStars >= 5 ? 3.1 : 3.6;
    const totalWidth = (clampedStars - 1) * spacing;
    const startX = 50 - totalWidth / 2;
    const yBase = shape === 'hexagon' ? 80 : shape === 'square' ? 81 : 80.5;

    return Array.from({ length: clampedStars }, (_, i) => {
      const cx = startX + i * spacing;
      const curveOffset =
        shape === 'circle'
          ? Math.abs(i - (clampedStars - 1) / 2) * (clampedStars >= 6 ? -0.9 : -1.1)
          : 0;
      const cy = yBase + curveOffset;
      const rOuter = starSize;
      const rInner = starSize * 0.45;
      const pts: string[] = [];
      for (let p = 0; p < 10; p++) {
        const angle = -Math.PI / 2 + (p * Math.PI) / 5;
        const r = p % 2 === 0 ? rOuter : rInner;
        pts.push(`${(cx + r * Math.cos(angle)).toFixed(2)},${(cy + r * Math.sin(angle)).toFixed(2)}`);
      }
      return (
        <polygon
          key={i}
          points={pts.join(' ')}
          fill={palette.starFill}
          stroke={palette.rimDark}
          strokeWidth="0.6"
        />
      );
    });
  };

  const renderEmblemArtwork = () => {
    const symGrad = `url(#sym-${uid})`;
    switch (emblemType) {
      case 'quill':
        return (
          <g>
            {/* Hand silhouette & precision calligraphy pen */}
            <path
              d="M34 66 C39 58, 45 55, 50 56 C55 58, 57 65, 51 70 L39 71 Z"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.4"
            />
            <path
              d="M42 57 L58 29 L63 32 L49 60 Z"
              fill={palette.symbolHighlight}
              stroke={palette.symbolShadow}
              strokeWidth="1.3"
            />
            <polygon points="58,29 65,24 63,32" fill={palette.rimLight} />
            <path
              d="M52 46 C59 44, 65 48, 66 54 C61 55, 57 52, 52 46 Z"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.2"
            />
          </g>
        );

      case 'torch':
        return (
          <g>
            {/* Raised gauntlet arm holding radiant academic torch/stylus */}
            <path
              d="M33 69 C35 58, 44 52, 53 54 C60 55, 65 62, 61 69 Z"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.4"
            />
            <path
              d="M45 55 L57 31 L64 35 L52 59 Z"
              fill={palette.symbolHighlight}
              stroke={palette.symbolShadow}
              strokeWidth="1.3"
            />
            <path
              d="M57 31 C55 24, 61 20, 66 23 C69 27, 66 33, 62 35 Z"
              fill={unlocked && rank >= 3 && palette.accentGlow ? palette.accentGlow : palette.rimLight}
              stroke={palette.symbolShadow}
              strokeWidth="1.1"
            />
          </g>
        );

      case 'helmet_cap':
        if (rank <= 2) {
          // Tactical academic cap (Rank I-II)
          return (
            <g>
              <path
                d="M28 54 C30 37, 46 31, 61 36 C68 39, 71 46, 70 54 Z"
                fill={symGrad}
                stroke={palette.symbolShadow}
                strokeWidth="1.5"
              />
              <path
                d="M27 54 Q50 49 74 57 Q53 63 27 57 Z"
                fill={palette.symbolHighlight}
                stroke={palette.symbolShadow}
                strokeWidth="1.3"
              />
              <circle cx="50" cy="43" r="3.2" fill={palette.rimLight} />
            </g>
          );
        }
        if (rank <= 4) {
          // Reinforced tactical helmet (Rank III-IV)
          return (
            <g>
              <path
                d="M27 56 C27 36, 40 28, 50 28 C60 28, 73 36, 73 56 C64 59, 36 59, 27 56 Z"
                fill={symGrad}
                stroke={palette.symbolShadow}
                strokeWidth="1.5"
              />
              <path
                d="M31 46 L69 46"
                stroke={palette.symbolShadow}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M36 37 L50 32 L64 37"
                fill="none"
                stroke={palette.symbolHighlight}
                strokeWidth="2"
                strokeLinecap="round"
              />
            </g>
          );
        }
        // Grand officer crest cap (Rank V-VIII)
        return (
          <g>
            <path
              d="M26 44 L50 30 L74 44 L67 56 L33 56 Z"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.5"
            />
            <path
              d="M32 55 Q50 62 68 55 L64 62 Q50 67 36 62 Z"
              fill={palette.symbolHighlight}
              stroke={palette.symbolShadow}
              strokeWidth="1.3"
            />
            <polygon points="50,34 53,41 60,41 54,45 56,52 50,48 44,52 46,45 40,41 47,41" fill={palette.rimLight} />
          </g>
        );

      case 'book':
        if (rank <= 4) {
          // Bound tome / encyclopedic book
          return (
            <g>
              <path
                d="M33 34 L59 29 L68 59 L42 66 Z"
                fill={symGrad}
                stroke={palette.symbolShadow}
                strokeWidth="1.5"
              />
              <path
                d="M33 34 L42 66 L36 65 L28 36 Z"
                fill={palette.symbolShadow}
              />
              <path
                d="M42 40 L55 37 M44 47 L57 44"
                stroke={palette.symbolHighlight}
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle cx="51" cy="54" r="3.5" fill={palette.symbolHighlight} />
            </g>
          );
        }
        // Open illuminated grand codex (Rank V-VIII)
        return (
          <g>
            <path
              d="M24 38 C34 34, 45 36, 50 41 C55 36, 66 34, 76 38 L72 64 C63 60, 54 62, 50 67 C46 62, 37 60, 28 64 Z"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.5"
            />
            <line x1="50" y1="41" x2="50" y2="66" stroke={palette.symbolShadow} strokeWidth="1.6" />
            <circle cx="50" cy="32" r="4" fill={palette.rimLight} />
          </g>
        );

      case 'spartan':
        return (
          <g>
            {/* Guardian Spartan / Athena Helm */}
            <path
              d="M32 45 C32 30, 42 25, 50 25 C58 25, 68 30, 68 45 L65 66 L55 62 L55 48 L45 48 L45 62 L35 66 Z"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.5"
            />
            <path
              d="M47 22 L50 16 L53 22 L52 38 L48 38 Z"
              fill={palette.symbolHighlight}
            />
            {/* Glowing visor eyes on Rank III+ */}
            <polygon
              points="39,44 47,47 40,50"
              fill={unlocked && rank >= 3 && palette.accentGlow ? palette.accentGlow : palette.symbolShadow}
            />
            <polygon
              points="61,44 53,47 60,50"
              fill={unlocked && rank >= 3 && palette.accentGlow ? palette.accentGlow : palette.symbolShadow}
            />
          </g>
        );

      case 'atom':
        return (
          <g>
            <ellipse
              cx="50"
              cy="48"
              rx="20"
              ry="8"
              transform="rotate(35 50 48)"
              fill="none"
              stroke={palette.symbolHighlight}
              strokeWidth="2.5"
            />
            <ellipse
              cx="50"
              cy="48"
              rx="20"
              ry="8"
              transform="rotate(-35 50 48)"
              fill="none"
              stroke={palette.symbolMid}
              strokeWidth="2.5"
            />
            <ellipse
              cx="50"
              cy="48"
              rx="20"
              ry="8"
              transform="rotate(90 50 48)"
              fill="none"
              stroke={palette.rimLight}
              strokeWidth="2"
            />
            <circle
              cx="50"
              cy="48"
              r="5.5"
              fill={unlocked && rank >= 3 && palette.accentGlow ? palette.accentGlow : palette.symbolHighlight}
              stroke={palette.symbolShadow}
              strokeWidth="1.2"
            />
          </g>
        );

      default:
        // star_seal (Voz Ativa)
        return (
          <g>
            <polygon
              points="50,24 56,40 73,40 59,50 64,66 50,56 36,66 41,50 27,40 44,40"
              fill={symGrad}
              stroke={palette.symbolShadow}
              strokeWidth="1.5"
            />
            <circle cx="50" cy="48" r="7" fill={palette.symbolHighlight} stroke={palette.symbolShadow} strokeWidth="1.2" />
          </g>
        );
    }
  };

  const renderBaseShape = () => {
    const rimGrad = `url(#rim-${uid})`;
    const faceGrad = `url(#face-${uid})`;

    if (shape === 'hexagon') {
      return (
        <g>
          <polygon
            points="50,5 89,27 89,73 50,95 11,73 11,27"
            fill={rimGrad}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points="50,12 82,30 82,70 50,88 18,70 18,30"
            fill={faceGrad}
            stroke={palette.rimDark}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    if (shape === 'square') {
      return (
        <g>
          <rect
            x="9"
            y="9"
            width="82"
            height="82"
            rx="14"
            fill={rimGrad}
            stroke={palette.stroke}
            strokeWidth="2"
          />
          <rect
            x="16"
            y="16"
            width="68"
            height="68"
            rx="9"
            fill={faceGrad}
            stroke={palette.rimDark}
            strokeWidth="1.6"
          />
        </g>
      );
    }

    return (
      <g>
        <circle
          cx="50"
          cy="50"
          r="43"
          fill={rimGrad}
          stroke={palette.stroke}
          strokeWidth="2"
        />
        <circle
          cx="50"
          cy="50"
          r="35.5"
          fill={faceGrad}
          stroke={palette.rimDark}
          strokeWidth="1.8"
        />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 100 100"
      className={`${SIZE_CLASSES[size]} select-none shrink-0 ${
        unlocked ? 'drop-shadow-[0_6px_12px_rgba(0,0,0,0.48)]' : 'opacity-45'
      } ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.rimLight} />
          <stop offset="52%" stopColor={palette.rimMid} />
          <stop offset="100%" stopColor={palette.rimDark} />
        </linearGradient>
        <linearGradient id={`face-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={palette.faceTop} />
          <stop offset="100%" stopColor={palette.faceBottom} />
        </linearGradient>
        <linearGradient id={`sym-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.symbolHighlight} />
          <stop offset="55%" stopColor={palette.symbolMid} />
          <stop offset="100%" stopColor={palette.symbolShadow} />
        </linearGradient>
      </defs>

      {renderBaseShape()}
      {renderEmblemArtwork()}
      {renderStars()}
    </svg>
  );
};
