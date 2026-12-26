import type { CSSProperties } from 'react';

import { getCowLook, type CowLook } from '@/lib/race-engine';
import { cn } from '@/lib/utils';

interface CowAvatarProps {
  index: number;
  name: string;
  seed: number;
  look?: CowLook;
  className?: string;
  title?: string;
  style?: CSSProperties;
}

/**
 * Cute deterministic cow portrait used in cards and the winner modal.
 * It mirrors the palette + accessories drawn on the race canvas.
 */
export function CowAvatar({ index, name, seed, look, className, title, style }: CowAvatarProps) {
  const cowLook = look ?? getCowLook(index, name, seed);
  const palette = cowLook.palette;
  const clipId = `cow-body-${palette.accent.replace('#', '')}-${cowLook.paletteIndex}-${cowLook.headAccessory}-${cowLook.neckAccessory}`;
  const head =
    cowLook.headAccessory === 'sunglasses'
      ? 'sunglasses'
      : cowLook.headAccessory === 'cowboy'
        ? 'cowboy'
        : 'none';
  const neckRing = cowLook.neckAccessory;
  const spotPattern = index % 3;

  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label={title ?? `Chú bò ${name}`}
      className={cn('block shrink-0 drop-shadow-[0_3px_2px_rgba(74,46,26,0.2)]', className)}
      style={style}
    >
      <title>{title ?? `Chú bò ${name}`}</title>
      <defs>
        <clipPath id={`${clipId}-head`}>
          <rect x="24" y="30" width="72" height="62" rx="29" />
        </clipPath>
      </defs>

      {/* soft background disc */}
      <circle cx="60" cy="62" r="55" fill="#fff8e8" />
      <circle cx="60" cy="62" r="55" fill="none" stroke={palette.base} strokeWidth="5" opacity="0.55" />

      {/* ears */}
      <g>
        <ellipse cx="22" cy="48" rx="12" ry="8" transform="rotate(-28 22 48)" fill={palette.base} stroke="#4a2e1a" strokeWidth="3" />
        <ellipse cx="22" cy="49" rx="6.5" ry="4" transform="rotate(-28 22 49)" fill={palette.cheek} opacity="0.8" />
        <ellipse cx="98" cy="48" rx="12" ry="8" transform="rotate(28 98 48)" fill={palette.base} stroke="#4a2e1a" strokeWidth="3" />
        <ellipse cx="98" cy="49" rx="6.5" ry="4" transform="rotate(28 98 49)" fill={palette.cheek} opacity="0.8" />
      </g>

      {/* horns */}
      <g fill={palette.horn} stroke="#4a2e1a" strokeWidth="3" strokeLinejoin="round">
        <path d="M34 38 C26 28 28 18 36 14 C36 23 41 28 46 33 Z" />
        <path d="M86 38 C94 28 92 18 84 14 C84 23 79 28 74 33 Z" />
      </g>

      {/* head + spots */}
      <rect x="24" y="30" width="72" height="62" rx="29" fill={palette.base} />
      <g clipPath={`url(#${clipId}-head)`}>
        {spotPattern === 0 && (
          <>
            <ellipse cx="36" cy="42" rx="16" ry="11" transform="rotate(-22 36 42)" fill={palette.spot} />
            <ellipse cx="92" cy="72" rx="14" ry="10" transform="rotate(18 92 72)" fill={palette.spotAlt} opacity="0.85" />
          </>
        )}
        {spotPattern === 1 && (
          <>
            <ellipse cx="88" cy="40" rx="17" ry="12" transform="rotate(20 88 40)" fill={palette.spot} />
            <ellipse cx="32" cy="78" rx="15" ry="10" transform="rotate(-16 32 78)" fill={palette.spotAlt} opacity="0.85" />
          </>
        )}
        {spotPattern === 2 && (
          <>
            <ellipse cx="60" cy="32" rx="18" ry="9" fill={palette.spot} />
            <ellipse cx="27" cy="64" rx="12" ry="9" fill={palette.spotAlt} opacity="0.85" />
            <ellipse cx="96" cy="58" rx="11" ry="8" fill={palette.spot} opacity="0.9" />
          </>
        )}
      </g>
      <rect x="24" y="30" width="72" height="62" rx="29" fill="none" stroke="#4a2e1a" strokeWidth="3.5" />

      {/* hair tuft */}
      <path d="M52 31 Q55 20 61 24 Q65 16 70 29" fill={palette.spot} stroke="#4a2e1a" strokeWidth="2.6" strokeLinejoin="round" />

      {/* cheeks */}
      <ellipse cx="34" cy="74" rx="7" ry="4.5" fill={palette.cheek} opacity="0.65" />
      <ellipse cx="86" cy="74" rx="7" ry="4.5" fill={palette.cheek} opacity="0.65" />

      {/* eyes or sunglasses */}
      {head !== 'sunglasses' && (
        <g>
          <circle cx="45" cy="58" r="5.4" fill="#2f2118" />
          <circle cx="43.4" cy="56.2" r="1.8" fill="#ffffff" />
          <circle cx="75" cy="58" r="5.4" fill="#2f2118" />
          <circle cx="73.4" cy="56.2" r="1.8" fill="#ffffff" />
          <path d="M39 49 Q45 46 51 49" fill="none" stroke="#4a2e1a" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
          <path d="M69 49 Q75 46 81 49" fill="none" stroke="#4a2e1a" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
        </g>
      )}

      {/* snout */}
      <ellipse cx="60" cy="80" rx="23" ry="15" fill={palette.snout} stroke="#4a2e1a" strokeWidth="3" />
      <ellipse cx="51" cy="80" rx="3" ry="4.2" fill="#5c3424" />
      <ellipse cx="69" cy="80" rx="3" ry="4.2" fill="#5c3424" />
      <path d="M54 88 Q60 92 66 88" fill="none" stroke="#7c4530" strokeWidth="2.6" strokeLinecap="round" />

      {/* sunglasses */}
      {head === 'sunglasses' && (
        <g>
          <path d="M27 55 L34 57 M86 57 L93 55" stroke="#1f1f29" strokeWidth="4" strokeLinecap="round" />
          <rect x="32" y="49" width="26" height="16" rx="7" fill="#242631" stroke="#0f1017" strokeWidth="2.4" />
          <rect x="62" y="49" width="26" height="16" rx="7" fill="#242631" stroke="#0f1017" strokeWidth="2.4" />
          <path d="M58 55 Q60 53 62 55" fill="none" stroke="#0f1017" strokeWidth="2.6" />
          <path d="M37 53 L45 53" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
          <path d="M67 53 L75 53" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
        </g>
      )}

      {/* cowboy hat */}
      {head === 'cowboy' && (
        <g>
          <ellipse cx="60" cy="34" rx="43" ry="10" fill="#b3733a" stroke="#4a2e1a" strokeWidth="3" />
          <path d="M38 34 Q38 8 60 8 Q82 8 82 34 Z" fill="#c78748" stroke="#4a2e1a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M39 27 Q60 32 81 27 L81 34 Q60 38 39 34 Z" fill={palette.accent} opacity="0.95" />
          <circle cx="60" cy="31" r="3" fill="#ffe084" stroke="#4a2e1a" strokeWidth="1.6" />
        </g>
      )}

      {/* bandana / scarf */}
      {neckRing === 'scarf' && (
        <g>
          <path d="M26 92 Q60 107 94 92 L94 102 Q60 118 26 102 Z" fill={palette.accent} stroke="#4a2e1a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M78 97 Q94 96 100 106 Q88 110 79 104 Z" fill={palette.accent} stroke="#4a2e1a" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx="44" cy="101" r="2" fill="#fff8e8" opacity="0.8" />
          <circle cx="60" cy="104" r="2" fill="#fff8e8" opacity="0.8" />
          <circle cx="75" cy="101" r="2" fill="#fff8e8" opacity="0.8" />
        </g>
      )}

      {/* cowbell */}
      {neckRing === 'bell' && (
        <g>
          <path d="M30 92 Q60 103 90 92" fill="none" stroke="#5b3a2a" strokeWidth="7" strokeLinecap="round" />
          <path d="M30 92 Q60 103 90 92" fill="none" stroke="#8b5e3c" strokeWidth="3" strokeLinecap="round" />
          <circle cx="60" cy="104" r="9.5" fill="#ffd23f" stroke="#9c640c" strokeWidth="3" />
          <circle cx="57" cy="101" r="2.4" fill="#fff6c8" opacity="0.85" />
          <path d="M52 108 Q60 112 68 108" fill="none" stroke="#9c640c" strokeWidth="2" strokeLinecap="round" />
          <circle cx="60" cy="112" r="2.2" fill="#9c640c" />
        </g>
      )}
    </svg>
  );
}
