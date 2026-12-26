'use client';

import { motion } from 'framer-motion';

import { cn } from '@/lib/utils';

interface BombSpriteProps {
  /** 0 = calm, 1 = about to blow. Drives glow, red tint and shake speed. */
  intensity?: number;
  className?: string;
  /** Gentle idle bob/float when the bomb is not ticking (home page, lobby). */
  idle?: boolean;
}

export function BombSprite({ intensity = 0.25, className, idle = false }: BombSpriteProps) {
  const level = Math.min(1, Math.max(0, Number.isFinite(intensity) ? intensity : 0));
  const shake = level > 0.02;
  const duration = Math.max(0.12, 0.72 - level * 0.56);
  const amp = 1 + level * 6;
  const glowBlur = 14 + level * 34;
  const glowAlpha = 0.35 + level * 0.55;
  const red = Math.round(150 - level * 110);
  const green = Math.round(150 - level * 120);
  const blue = Math.round(30 - level * 25);

  return (
    <motion.div
      className={cn('relative aspect-square select-none', className)}
      animate={
        idle
          ? { y: [0, -8, 0], rotate: [0, -3, 3, 0] }
          : shake
            ? {
                x: [0, -amp, amp * 0.85, -amp * 0.75, amp * 0.5, 0],
                y: [0, amp * 0.5, -amp * 0.55, amp * 0.35, -amp * 0.25, 0],
                rotate: [0, -level * 7 - 2, level * 7 + 2, -level * 4, level * 4, 0],
              }
            : { y: [0, -4, 0], rotate: [0, -1.5, 1.5, 0] }
      }
      transition={
        idle
          ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
          : { duration: shake ? duration : 2.4, repeat: Infinity, ease: 'easeInOut' }
      }
      style={{
        filter: `drop-shadow(0 0 ${glowBlur}px rgba(255, ${GreenForGlow(level)}, ${blue}, ${glowAlpha}))`,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 200 200" className="h-full w-full overflow-visible">
        <defs>
          <radialGradient id="bombBody" cx="34%" cy="28%" r="80%">
            <stop offset="0%" stopColor="#5b6488" />
            <stop offset="35%" stopColor={level > 0.55 ? '#2a1414' : '#1c2140'} />
            <stop offset="100%" stopColor="#070914" />
          </radialGradient>
          <linearGradient id="bombCap" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={level > 0.5 ? '#ff9a5c' : '#9aa3c7'} />
            <stop offset="100%" stopColor={level > 0.5 ? '#b3341a' : '#3a4168'} />
          </linearGradient>
          <radialGradient id="bombGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={`rgb(255 ${green} ${blue})`} stopOpacity={0.45 + level * 0.35} />
            <stop offset="60%" stopColor={`rgb(255 ${Math.round(green * 0.55)} 10)`} stopOpacity={0.25 + level * 0.25} />
            <stop offset="100%" stopColor="rgb(255 60 0)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bombShine" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* heat halo */}
        <circle cx="100" cy="118" r="88" fill="url(#bombGlow)" style={{ opacity: 0.5 + level * 0.5 }} />
        {level > 0.6 && (
          <motion.circle
            cx="100"
            cy="118"
            r="78"
            fill="none"
            stroke={`rgba(255, ${Math.round(100 - level * 60)}, 20, 0.55)`}
            strokeWidth={4 + level * 4}
            animate={{ r: [74, 86, 74], opacity: [0.7, 0.15, 0.7] }}
            transition={{ duration: Math.max(0.25, 0.8 - level * 0.5), repeat: Infinity }}
          />
        )}

        {/* fuse */}
        <path
          d="M100 50 C 104 34, 128 42, 136 30 C 142 21, 152 20, 160 24"
          fill="none"
          stroke="#c9925a"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <path
          d="M100 50 C 104 34, 128 42, 136 30 C 142 21, 152 20, 160 24"
          fill="none"
          stroke="#f5c78e"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="4 9"
        />

        {/* cap */}
        <rect x="76" y="40" width="48" height="28" rx="9" fill="url(#bombCap)" stroke="#090c1e" strokeWidth="4" />
        <rect x="84" y="46" width="16" height="6" rx="3" fill="#ffffff" opacity="0.35" />

        {/* body */}
        <circle cx="100" cy="116" r="63" fill="url(#bombBody)" stroke="#05060f" strokeWidth="5" />
        <ellipse cx="78" cy="90" rx="24" ry="16" fill="url(#bombShine)" opacity="0.55" transform="rotate(-24 78 90)" />
        <circle cx="77" cy="83" r="5" fill="#ffffff" opacity="0.85" />

        {/* angry-ish brow highlight to feel alive */}
        <path
          d="M82 126 C 92 119, 108 119, 118 126"
          fill="none"
          stroke={level > 0.55 ? '#ff6a3d' : '#6f7bb4'}
          strokeWidth="5"
          strokeLinecap="round"
          opacity={0.85}
        />
        <circle cx="86" cy="112" r="4" fill={level > 0.55 ? '#ffb347' : '#8e9bdb'} opacity={0.85} />
        <circle cx="114" cy="112" r="4" fill={level > 0.55 ? '#ffb347' : '#8e9bdb'} opacity={0.85} />

        {/* spark */}
        <g transform="translate(162 22)">
          <g className="bomb-fuse-spark">
            <path d="M0 -16 L4 -5 L16 0 L4 5 L0 16 L-4 5 L-16 0 L-4 -5 Z" fill="#ffd23f" />
            <path d="M0 -8 L2 -2 L8 0 L2 2 L0 8 L-2 2 L-8 0 L-2 -2 Z" fill="#fff7c2" />
          </g>
          <circle r={10 + level * 8} fill="#ffb347" opacity={0.22 + level * 0.25} />
        </g>
      </svg>
    </motion.div>
  );
}

function GreenForGlow(level: number): number {
  return Math.round(160 - level * 120);
}
