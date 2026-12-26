'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Gamepad2, Plus, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';

import { AppHeader } from '@/components/AppHeader';
import { Arena } from '@/components/Arena';
import { AvatarPicker } from '@/components/AvatarPicker';
import { LobbySettings } from '@/components/LobbySettings';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ShuffleBag } from '@/lib/challenges';
import {
  DEFAULT_SETTINGS,
  continueAfterExplosion,
  createLobbyState,
  explodeBomb,
  joinPlayer,
  passBomb,
  startNewGame,
  updateSettings,
} from '@/lib/game';
import { sfx } from '@/lib/sound';
import { AVATARS, MAX_NAME_LENGTH, MAX_PLAYERS, MIN_PLAYERS, type RoomSettings, type RoomState } from '@/lib/types';
import { cleanPlayerName, cn } from '@/lib/utils';

interface SetupPlayer {
  id: string;
  name: string;
  avatar: string;
}

const INITIAL_PLAYERS: SetupPlayer[] = [
  { id: 'local-p1', name: 'An', avatar: '🐸' },
  { id: 'local-p2', name: 'Bình', avatar: '🐯' },
  { id: 'local-p3', name: 'Chi', avatar: '🐼' },
];

export function LocalGame() {
  const [stage, setStage] = useState<'setup' | 'game'>('setup');
  const [setupPlayers, setSetupPlayers] = useState<SetupPlayer[]>(INITIAL_PLAYERS);
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_SETTINGS);
  const [state, setState] = useState<RoomState | null>(null);
  const stateRef = useRef<RoomState | null>(null);
  const bagRef = useRef<ShuffleBag | null>(null);
  const nextIdRef = useRef(INITIAL_PLAYERS.length + 1);
  const lastPunishmentRef = useRef<string | null>(null);

  if (!bagRef.current) bagRef.current = new ShuffleBag('mixed');

  const commit = useCallback((next: RoomState | null) => {
    stateRef.current = next;
    setState(next);
  }, []);

  /* ---------------- Host timer: explosion ---------------- */

  useEffect(() => {
    if (stage !== 'game' || !state || state.phase !== 'playing' || !state.game) return;
    const game = state.game;
    const delay = Math.max(0, game.startedAt + game.fuseMs - Date.now());
    const timer = window.setTimeout(() => {
      const current = stateRef.current;
      if (!current || current.phase !== 'playing' || !current.game) return;
      const next = explodeBomb(current, Date.now(), Math.random, lastPunishmentRef.current);
      if (next.explosion?.punishment) lastPunishmentRef.current = next.explosion.punishment.id;
      if (next !== current) commit(next);
    }, delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, state?.phase, state?.game?.roundId, state?.game?.startedAt, state?.game?.fuseMs, commit]);

  /* ---------------- Setup actions ---------------- */

  const updatePlayer = (id: string, patch: Partial<SetupPlayer>) => {
    setSetupPlayers((current) => current.map((player) => (player.id === id ? { ...player, ...patch } : player)));
  };

  const addPlayer = () => {
    if (setupPlayers.length >= MAX_PLAYERS) return;
    const usedAvatars = new Set(setupPlayers.map((player) => player.avatar));
    const avatar = AVATARS.find((candidate) => !usedAvatars.has(candidate)) ?? AVATARS[setupPlayers.length % AVATARS.length];
    const id = `local-p${nextIdRef.current}`;
    nextIdRef.current += 1;
    setSetupPlayers((current) => [...current, { id, name: '', avatar }]);
    sfx.click();
  };

  const removePlayer = (id: string) => {
    setSetupPlayers((current) => (current.length <= MIN_PLAYERS ? current : current.filter((player) => player.id !== id)));
  };

  const namesValid = setupPlayers.every((player) => cleanPlayerName(player.name).length > 0);
  const canStart = setupPlayers.length >= MIN_PLAYERS && namesValid;

  const handleStart = () => {
    if (!canStart) {
      if (!namesValid) toast.error('Nhập tên cho tất cả người chơi trước nhé!');
      else toast.error(`Cần ít nhất ${MIN_PLAYERS} người chơi để bắt đầu!`);
      return;
    }
    const cleaned = setupPlayers.map((player, index) => ({
      ...player,
      name: cleanPlayerName(player.name) || `Người chơi ${index + 1}`,
    }));
    const first = cleaned[0];
    let next = createLobbyState('local', first.id, first.name, first.avatar, Date.now());
    for (const player of cleaned.slice(1)) {
      next = joinPlayer(next, { id: player.id, name: player.name, avatar: player.avatar }, Date.now()).state;
    }
    next = updateSettings(next, first.id, settings, Date.now());
    next = startNewGame(next, first.id, bagRef.current!, Date.now(), Math.random);
    lastPunishmentRef.current = null;
    sfx.unlock();
    sfx.click();
    commit(next);
    setStage('game');
  };

  /* ---------------- Game actions ---------------- */

  const handlePass = useCallback(
    (extra?: { targetId?: string }) => {
      const current = stateRef.current;
      if (!current || current.phase !== 'playing' || !current.game) return;
      const next = passBomb(
        current,
        {
          holderId: current.game.holderId,
          challengeId: current.game.challenge.id,
          targetId: extra?.targetId,
        },
        bagRef.current!,
        Date.now(),
        Math.random,
      );
      if (next !== current) commit(next);
    },
    [commit],
  );

  const handleContinue = useCallback(() => {
    const current = stateRef.current;
    if (!current || current.phase !== 'exploded') return;
    const next = continueAfterExplosion(current, current.hostId, bagRef.current!, Date.now(), Math.random);
    if (next !== current) commit(next);
  }, [commit]);

  const handlePlayAgain = useCallback(() => {
    const current = stateRef.current;
    if (!current || current.phase !== 'gameover') return;
    lastPunishmentRef.current = null;
    const next = startNewGame(current, current.hostId, bagRef.current!, Date.now(), Math.random);
    if (next !== current) commit(next);
  }, [commit]);

  const handleBackToLobby = useCallback(() => {
    sfx.stopTicking();
    commit(null);
    setStage('setup');
  }, [commit]);

  /* ---------------- Render: game ---------------- */

  if (stage === 'game' && state) {
    return (
      <div className="bg-party-grid relative min-h-screen overflow-x-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -left-24 size-80 rounded-full bg-[#ff5722]/20 blur-3xl" />
          <div className="absolute top-40 -right-24 size-96 rounded-full bg-[#38bdf8]/10 blur-3xl" />
        </div>
        <main className="relative mx-auto w-full max-w-[1200px] px-3 pt-4 pb-10 sm:px-6 sm:pt-6">
          <AppHeader
            right={
              <Badge variant="gold" className="hidden gap-1.5 px-3 py-1.5 text-[11px] tracking-normal normal-case sm:inline-flex">
                <Gamepad2 className="size-3.5" /> Chơi chung 1 máy
              </Badge>
            }
          />
          <Arena
            state={state}
            clientId={state.hostId}
            isLocal
            isHost
            onPass={handlePass}
            onContinue={handleContinue}
            onPlayAgain={handlePlayAgain}
            onBackToLobby={handleBackToLobby}
          />
        </main>
      </div>
    );
  }

  /* ---------------- Render: setup ---------------- */

  return (
    <div className="bg-party-grid relative min-h-screen overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 size-80 rounded-full bg-[#ff5722]/20 blur-3xl" />
        <div className="absolute top-40 -right-24 size-96 rounded-full bg-[#f472b6]/12 blur-3xl" />
      </div>
      <main className="relative mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6">
        <AppHeader />

        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Badge variant="ember" className="mb-2 gap-1.5 px-3 py-1.5 text-[11px] tracking-normal normal-case">
              <Gamepad2 className="size-3.5" /> Pass &amp; Play — chơi chung 1 máy
            </Badge>
            <h1 className="font-arcade text-3xl leading-none font-extrabold text-[#fff6e6] text-glow-ember sm:text-5xl">
              CHƠI NGAY <span className="text-[#ffd23f] text-glow-gold">1 MÁY</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed font-semibold text-muted-foreground">
              Thêm người chơi, chọn luật rồi chuyền tay chiếc điện thoại / tablet quanh phòng. Ai đang giữ máy là người
              đang ôm bom — vượt thử thách thật nhanh để chuyền đi nhé!
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-extrabold text-muted-foreground transition hover:border-white/25 hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" /> Về trang chủ
          </Link>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px]">
          {/* Players setup */}
          <Card className="glow-card border-white/10">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <span className="grid size-9 place-items-center rounded-xl border border-[#ff9a3d]/35 bg-[#ff7a1a]/12 text-[#ffb347]">
                    <Users className="size-4.5" />
                  </span>
                  Người chơi
                </CardTitle>
                <Badge variant="secondary" className="px-2.5 py-1 tracking-normal normal-case">
                  {setupPlayers.length}/{MAX_PLAYERS} người
                </Badge>
              </div>
              <p className="mt-1 text-xs font-semibold text-muted-foreground">
                Bấm vào avatar để đổi — mỗi người một emoji cho dễ nhận mặt nhé!
              </p>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {setupPlayers.map((player, index) => (
                <div
                  key={player.id}
                  className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#0d1230]/70 p-2.5 sm:gap-3"
                >
                  <span className="hidden w-5 shrink-0 text-center text-xs font-extrabold text-muted-foreground sm:block">
                    {index + 1}
                  </span>
                  <AvatarPicker
                    value={player.avatar}
                    name={cleanPlayerName(player.name) || `Người chơi ${index + 1}`}
                    onChange={(avatar) => updatePlayer(player.id, { avatar })}
                    className="size-14 text-3xl sm:size-15"
                  />
                  <div className="min-w-0 flex-1">
                    <Input
                      value={player.name}
                      onChange={(event) => updatePlayer(player.id, { name: event.target.value })}
                      maxLength={MAX_NAME_LENGTH}
                      placeholder={`Người chơi ${index + 1}`}
                      aria-label={`Tên người chơi ${index + 1}`}
                      autoComplete="off"
                      className={cn(!cleanPlayerName(player.name) && 'border-[#ff7a1a]/60')}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => removePlayer(player.id)}
                    disabled={setupPlayers.length <= MIN_PLAYERS}
                    aria-label={`Xoá ${player.name || `người chơi ${index + 1}`}`}
                    className="shrink-0 text-muted-foreground hover:text-red-300"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={addPlayer}
                disabled={setupPlayers.length >= MAX_PLAYERS}
                className="min-h-12 w-full border-2 border-dashed border-white/20 bg-white/[0.03] text-sm"
              >
                <Plus className="size-4" /> Thêm người chơi
              </Button>
              <p className="text-center text-[11px] font-semibold text-muted-foreground">
                Chơi từ {MIN_PLAYERS} đến {MAX_PLAYERS} người · mỗi người có {3} ❤️
              </p>
            </CardContent>
          </Card>

          {/* Settings + start */}
          <div className="space-y-4">
            <LobbySettings settings={settings} onChange={(partial) => setSettings((prev) => ({ ...prev, ...partial }))} />
            <Button
              type="button"
              variant="accent"
              size="xl"
              onClick={handleStart}
              disabled={!canStart}
              className="min-h-15 w-full text-lg"
            >
              💥 Bắt đầu!
            </Button>
            <p className="text-center text-xs font-semibold text-muted-foreground">
              {!namesValid
                ? 'Nhập đầy đủ tên người chơi để bắt đầu nhé!'
                : setupPlayers.length < MIN_PLAYERS
                  ? `Cần ít nhất ${MIN_PLAYERS} người chơi.`
                  : 'Cả phòng sẵn sàng chưa? Bấm Bắt đầu để thả bom thôi! 🎉'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
