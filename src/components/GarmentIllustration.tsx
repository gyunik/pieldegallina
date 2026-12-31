import React, { useId } from 'react';
import { JerseyPattern, SilhouetteType } from '../types';

interface GarmentIllustrationProps {
  silhouette: SilhouetteType;
  colorHex: string;
  isLight?: boolean;
  pattern?: JerseyPattern;
  size?: number;
}

export const GarmentIllustration: React.FC<GarmentIllustrationProps> = ({
  silhouette,
  colorHex,
  isLight = false,
  pattern = 'solid',
  size = 160,
}) => {
  const clipId = useId();
  const strokeColor = isLight ? '#1A1A1A' : 'rgba(255,255,255,0.28)';
  const shadowColor = isLight ? 'rgba(26,26,26,0.1)' : 'rgba(0,0,0,0.32)';

  const bodyPath =
    silhouette === 'oversized'
      ? 'M62 28 L20 50 L10 96 L44 106 L50 82 L48 176 L152 176 L150 82 L156 106 L190 96 L180 50 L138 28 C128 40 115 46 100 46 C85 46 72 40 62 28 Z'
      : silhouette === 'longsleeve'
        ? 'M64 30 L28 48 L12 138 L32 142 L48 74 L52 172 L148 172 L152 74 L168 142 L188 138 L172 48 L136 30 C128 42 114 48 100 48 C86 48 72 42 64 30 Z'
        : silhouette === 'hoodie'
          ? 'M64 38 L28 56 L14 138 L34 142 L50 76 L50 174 L150 174 L150 76 L166 142 L186 138 L172 56 L136 38 C126 50 112 56 100 56 C88 56 74 50 64 38 Z'
          : silhouette === 'tank'
            ? 'M68 28 L80 28 C84 52 116 52 120 28 L132 28 L136 62 C136 82 146 92 146 92 L146 174 L54 174 L54 92 C54 92 64 82 64 62 Z'
            : silhouette === 'polo'
              ? 'M64 30 L32 48 L18 82 L44 92 L52 72 L52 172 L148 172 L148 72 L156 92 L182 82 L168 48 L136 30 L100 44 Z'
              : 'M64 30 L32 48 L18 82 L44 92 L52 72 L52 172 L148 172 L148 72 L156 92 L182 82 L168 48 L136 30 C128 42 114 48 100 48 C86 48 72 42 64 30 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={bodyPath} />
        </clipPath>
      </defs>

      {silhouette === 'hoodie' && (
        <path
          d="M70 42 C70 16 130 16 130 42"
          fill={colorHex}
          stroke={strokeColor}
          strokeWidth="2.5"
        />
      )}

      {/* Base garment */}
      <path
        d={bodyPath}
        fill={colorHex}
        stroke={strokeColor}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Clipped patterns */}
      <g clipPath={`url(#${clipId})`}>
        {(pattern === 'sash' || pattern === 'sash-black') && (
          <>
            <polygon points="40,22 72,22 162,178 130,178" fill="#C8102E" />
            <line
              x1="40"
              y1="22"
              x2="130"
              y2="178"
              stroke={pattern === 'sash-black' ? '#C5A059' : '#1A1A1A'}
              strokeWidth="2"
            />
          </>
        )}

        {pattern === 'tricolor' && (
          <>
            <rect x="52" y="25" width="16" height="155" fill="#1A1A1A" />
            <rect x="76" y="25" width="16" height="155" fill="#FFFFFF" />
            <rect x="108" y="25" width="16" height="155" fill="#1A1A1A" />
            <rect x="132" y="25" width="16" height="155" fill="#FFFFFF" />
          </>
        )}

        {silhouette === 'hoodie' && (
          <>
            <path
              d="M68 124 L132 124 L138 158 L62 158 Z"
              fill={shadowColor}
              stroke={strokeColor}
              strokeWidth="1.5"
            />
            <rect x="50" y="164" width="100" height="10" fill={shadowColor} />
            <rect x="50" y="96" width="100" height="4" fill="#C8102E" />
          </>
        )}
      </g>

      {/* Collar & details */}
      {silhouette === 'polo' ? (
        <>
          <path
            d="M64 30 L84 48 L100 40 L116 48 L136 30"
            fill="#1A1A1A"
            stroke="#C8102E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="95" y="42" width="10" height="32" rx="2" fill="#1A1A1A" />
          <circle cx="100" cy="54" r="1.8" fill="#C5A059" />
          <circle cx="100" cy="65" r="1.8" fill="#C5A059" />
        </>
      ) : silhouette !== 'hoodie' ? (
        <path
          d="M72 32 C80 46 120 46 128 32"
          stroke={isLight ? '#1A1A1A' : '#C8102E'}
          strokeWidth="5"
          strokeLinecap="round"
        />
      ) : null}

      {/* Crest emblem on left chest */}
      <path
        d="M118 66 L130 66 L130 76 C130 81 124 84 124 84 C124 84 118 81 118 76 Z"
        fill="#FFFFFF"
        stroke="#1A1A1A"
        strokeWidth="1.5"
      />
      <line x1="119" y1="67" x2="129" y2="80" stroke="#C8102E" strokeWidth="2.5" />
    </svg>
  );
};
