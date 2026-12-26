'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Sparkles, Timer } from 'lucide-react';

import { BombSprite } from '@/components/BombSprite';
import { ChallengeCard } from '@/components/ChallengeCard';
import { ExplosionOverlay } from '@/components/ExplosionOverlay';
import { GameOverOverlay } from '@/components/GameOverOverlay';
import { PlayerRing } from '@/components/PlayerRing';
import { Badge } from '@/components/ui/badge';
import { sfx } from '@/lib/sound';
import type { RoomState } from '@/lib/types';
import { clamp, cn } from '@/lib/utils';

interface ArenaProps {
  state: RoomState;
  clientId: string;
  isLocal: boolean;
  /** Host (or local controller) can continue after explosions / start new games. */
  isHost: boolean;
  onPass: (extra?: { targetId?: string }) => void;
  onContinue: () => void;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function Arena({
  state,
  clientId,
  isLocal,
  isHost,
  onPass,
  onContinue,
  onPlayAgain,
  onBackToLobby,
}: ArenaProps) {
  const game = state.phase === 'playing' ? state.game : null;
  const explosion = state.phase === 'exploded' ? state.explosion : null;
  const roundId = game?.roundId ?? null;
  const startedAt = game?.startedAt ?? null;
  const fuseMs = game?.fuseMs ?? null;

  const intensityRef = useRef(0);
  const [intensity, setIntensity] = useState(0);
  const [shaking, setShaking] = useState(false);
  const shakeTimerRef = useRef<number | null>(null);
  const lastPassRef = useRef<{ roundId: string; count: number } | null>(null);
  const lastBoomRef = useRef<string | null>(null);
  const prevPhaseRef = useRef(state.phase);

  /* ---------------- bomb intensity + ticking ---------------- */

  useEffect(() => {
    if (!game || startedAt === null || fuseMs === null) {
      intensityRef.current = 0;
      setIntensity(0);
      return;
    }
    const update = () => {
      const raw = clamp((Date.now() - startedAt) / fuseMs, 0, 1);
      const eased = Math.pow(raw, 1.25);
      intensityRef.current = eased;
      setIntensity(eased);
    };
    update();
    const timer = window.setInterval(update, 90);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId, startedAt, fuseMs, Boolean(game)]);

  useEffect(() => {
    if (state.phase !== 'playing' || !roundId) {
      sfx.stopTicking();
      return;
    }
    sfx.unlock();
    sfx.startTicking(() => intensityRef.current);
    return () => sfx.stopTicking();
  }, [state.phase, roundId]);

  /* ---------------- pass swoosh ---------------- */

  useEffect(() => {
    if (!game) {
      lastPassRef.current = null;
      return;
    }
    const prev = lastPassRef.current;
    if (prev && prev.roundId === game.roundId && game.passCount > prev.count) {
      sfx.pass();
    }
    lastPassRef.current = { roundId: game.roundId, count: game.passCount };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.roundId, game?.passCount]);

  /* ---------------- boom + win sounds ---------------- */

  useEffect(() => {
    if (state.phase === 'exploded' && state.explosion) {
      if (lastBoomRef.current !== state.explosion.id) {
        lastBoomRef.current = state.explosion.id;
        sfx.stopTicking();
        sfx.boom();
        // Brief explosion screen shake (re-triggerable CSS animation).
        setShaking(false);
        window.requestAnimationFrame(() => {
          setShaking(true);
          if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
          shakeTimerRef.current = window.setTimeout(() => {
            setShaking(false);
            shakeTimerRef.current = null;
          }, 480);
        });
      }
    }
    const previousPhase = prevPhaseRef.current;
    if (state.phase === 'gameover' && previousPhase !== 'gameover') {
      sfx.stopTicking();
      sfx.win();
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase, state.explosion]);

  /* ---------------- wrong answer feedback ---------------- */

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, []);

  const handleWrong = useCallback(() => {
    sfx.wrong();
    setShaking(false);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    // Re-adding the class on the next frame restarts the CSS shake animation.
    window.requestAnimationFrame(() => {
      setShaking(true);
      shakeTimerRef.current = window.setTimeout(() => {
        setShaking(false);
        shakeTimerRef.current = null;
      }, 420);
    });
  }, []);

  if (state.phase === 'lobby') return null;

  const holderId = game?.holderId ?? explosion?.holderId ?? null;
  const holder = holderId ? state.players.find((player) => player.id === holderId) ?? null : null;
  const winner = state.winnerId ? state.players.find((player) => player.id === state.winnerId) ?? null : null;
  const selfPlayer = state.players.find((player) => player.id === clientId);
  const spectating = !isLocal && Boolean(selfPlayer?.spectator) && (state.phase === 'playing' || state.phase === 'exploded');
  const interactive = !isLocal && holderId !== null ? clientId === holderId : isLocal;

  return (
    <div className="relative">
      {spectating && (
        <div className="mx-auto mb-3 max-w-xl rounded-2xl border border-[#38bdf8]/35 bg-[#38bdf8]/10 px-4 py-2.5 text-center text-xs font-extrabold text-[#bae6fd]">
          👀 Bạn đang xem ván này — sẽ được tham gia ngay khi chủ phòng mở ván mới!
        </div>
      )}

      {game && holder && (
        <div className="mx-auto mb-3 flex max-w-[1120px] flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="gold" className="gap-1 px-3 py-1.5 tracking-normal normal-case">
              <Sparkles className="size-3.5" /> Vòng {game.roundNumber}
            </Badge>
            <Badge variant="outline" className="gap-1 px-3 py-1.5 tracking-normal normal-case">
              <Timer className="size-3.5 text-[#38bdf8]" /> Đã chuyền {game.passCount} lần
            </Badge>
            <Badge variant="ember" className="gap-1 px-3 py-1.5 tracking-normal normal-case">
              <Bomb className="size-3.5" /> {holder.name} đang giữ bom
            </Badge>
          </div>
          <span className="hidden text-[11px] font-bold text-muted-foreground sm:inline">
            Ngòi nổ bí mật — không ai biết khi nào BÙM! 🤫
          </span>
        </div>
      )}

      <div
        className={cn(
          'relative mx-auto w-full max-w-[1120px] overflow-hidden rounded-[2.25rem] border border-white/10 bg-[#0a0e26]/80 px-3 py-5 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] sm:px-5 lg:h-[860px] lg:px-0 lg:py-0 xl:h-[880px]',
          shaking && 'animate-shake',
        )}
      >
        {/* Heat glow driven by hidden fuse progress */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[2.25rem] transition-opacity duration-150"
          style={{
            opacity: state.phase === 'playing' ? 0.2 + intensity * 0.75 : 0,
            background:
              'radial-gradient(ellipse at 50% 55%, rgba(255, 92, 30, 0.6) 0%, rgba(255, 40, 20, 0.22) 42%, transparent 72%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[2.25rem]"
          style={{
            boxShadow:
              state.phase === 'playing'
                ? `inset 0 0 ${40 + intensity * 90}px rgba(255, 70, 20, ${0.08 + intensity * 0.34})`
                : 'none',
          }}
        />

        <div className="relative flex flex-col items-center gap-4 lg:block lg:h-full">
          <PlayerRing players={state.players} holderId={holderId} clientId={isLocal ? null : clientId} winnerId={state.winnerId} />

          <div className="relative z-10 w-full max-w-[540px] lg:absolute lg:top-1/2 lg:left-1/2 lg:w-[380px] lg:max-w-none lg:-translate-x-1/2 lg:-translate-y-1/2 xl:w-[440px]">
            {game && holder ? (
              <ChallengeCard
                key={game.challenge.id}
                challenge={game.challenge}
                players={state.players}
                holderId={game.holderId}
                holderName={holder.name}
                interactive={interactive}
                isLocal={isLocal}
                onPass={onPass}
                onWrong={handleWrong}
              />
            ) : (
              <div className="spotlight-card grid min-h-56 place-items-center rounded-3xl border border-white/10 p-6 text-center">
                <div>
                  <p className="text-5xl" aria-hidden="true">
                    {state.phase === 'gameover' ? '🏆' : '💥'}
                  </p>
                  <p className="font-display mt-2 text-2xl font-extrabold text-foreground">
                    {state.phase === 'gameover' ? 'Ván đấu đã ngã ngũ!' : 'BÙM! Bom vừa nổ!'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Decorative bomb in the corner for extra tension */}
        {state.phase === 'playing' && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 hidden sm:block lg:top-4 lg:right-4">
            <BombSprite intensity={intensity} className="size-14 lg:size-16" />
          </div>
        )}
      </div>

      <div className="sr-only" aria-live="polite">
        {game && holder ? `${holder.name} đang giữ bom.` : state.phase === 'exploded' ? 'Bom đã nổ!' : ''}
      </div>

      {explosion && (
        <ExplosionOverlay
          explosion={explosion}
          players={state.players}
          canContinue={isHost}
          isLocal={isLocal}
          onContinue={onContinue}
        />
      )}

      {state.phase === 'gameover' && (
        <GameOverOverlay
          winner={winner}
          canControl={isHost}
          isLocal={isLocal}
          onPlayAgain={onPlayAgain}
          onBackToLobby={onBackToLobby}
        />
      )}
    </div>
  );
}
