'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Flag, Play, Plus, Settings2, Sparkles, Users } from 'lucide-react';
import { toast } from 'sonner';

import { AppHeader } from '@/components/app-header';
import { Hint } from '@/components/hint';
import { RaceCanvas } from '@/components/race-canvas';
import { SetupPanel } from '@/components/setup-panel';
import { WinnerDialog } from '@/components/winner-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DEFAULT_ENTRIES,
  DEFAULT_NAMES,
  MAX_COWS,
  MIN_COWS,
  QUICK_PRESETS,
  entriesFromNames,
  entriesToText,
  reconcileEntries,
  shuffleEntries,
  type QuickPreset,
} from '@/lib/entries';
import { generateHostSecret, generateRoomId, saveHostSecret } from '@/lib/room-utils';
import { sfx } from '@/lib/sound';
import { isSupabaseConfigured } from '@/lib/supabase';
import { loadMuted, loadSetup, saveMuted, saveSetup } from '@/lib/storage';
import type {
  ActiveRace,
  CowEntry,
  RaceDuration,
  RaceMode,
  RaceResults,
  RaceSetupSnapshot,
  RaceStatus,
} from '@/lib/types';
import { cn, randomSeed } from '@/lib/utils';

const DEFAULT_RAW_TEXT = DEFAULT_NAMES.join('\n');

const STATUS_META: Record<
  RaceStatus,
  { label: string; badge: 'sun' | 'orange' | 'pink' | 'green'; subtitle: string }
> = {
  idle: {
    label: 'Sẵn sàng xuất phát',
    badge: 'sun',
    subtitle: 'Bò đang khởi động ở vạch xuất phát — nhập danh sách, chọn luật chơi rồi bấm ỤM BÒ nhé!',
  },
  countdown: {
    label: 'Chuẩn bị ỤM BÒ',
    badge: 'orange',
    subtitle: 'Cùng đếm ngược 3… 2… 1… rồi xem bò nào phi nhanh nhất!',
  },
  racing: {
    label: 'Đang đua',
    badge: 'pink',
    subtitle: 'Bò đang phi nước đại trên đồng cỏ — ai về nhất chờ về đích nha!',
  },
  finished: {
    label: 'Đã về đích',
    badge: 'green',
    subtitle: 'ỤM BÒ đã cán đích! Xem quán quân ngay thôi.',
  },
};

interface CowRaceAppProps {
  /** Optional helper banner shown above the header (e.g. local fallback notice). */
  topNotice?: ReactNode;
  /** Whether to show the watch-party room creation banner on this page. */
  showRoomCta?: boolean;
}

export function CowRaceApp({ topNotice, showRoomCta = true }: CowRaceAppProps = {}) {
  const roomConfigured = isSupabaseConfigured();
  const [hydrated, setHydrated] = useState(false);
  const [entries, setEntries] = useState<CowEntry[]>(DEFAULT_ENTRIES);
  const [rawText, setRawText] = useState(DEFAULT_RAW_TEXT);
  const [durationSec, setDurationSec] = useState<RaceDuration>(20);
  const [mode, setMode] = useState<RaceMode>('winner');
  const [removeWinner, setRemoveWinner] = useState(false);
  const [seed, setSeed] = useState<number>(168168);
  const [muted, setMuted] = useState(false);

  const [status, setStatus] = useState<RaceStatus>('idle');
  const [activeRace, setActiveRace] = useState<ActiveRace | null>(null);
  const [results, setResults] = useState<RaceResults | null>(null);
  const [winnerOpen, setWinnerOpen] = useState(false);
  const [roomInfoOpen, setRoomInfoOpen] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);

  const didHydrateRef = useRef(false);
  const runIdRef = useRef(0);
  const processedRunRef = useRef<number | null>(null);
  const arenaRef = useRef<HTMLDivElement>(null);

  const locked = status !== 'idle';

  const scrollToArenaOnMobile = () => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(max-width: 1023px)').matches) return;
    window.requestAnimationFrame(() => {
      arenaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  /* ------------------------------------------------------------------ */
  /* Hydration & persistence                                             */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (didHydrateRef.current) return;
    didHydrateRef.current = true;

    const stored = loadSetup();
    const storedMuted = loadMuted();
    setMuted(storedMuted);
    sfx.setMuted(storedMuted);

    if (stored) {
      setEntries(stored.entries);
      setRawText(entriesToText(stored.entries));
      setDurationSec(stored.durationSec);
      setMode(stored.mode);
      setRemoveWinner(stored.removeWinner);
      setSeed(stored.seed);
    } else {
      setSeed(randomSeed());
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveSetup({ entries, durationSec, mode, removeWinner, seed });
  }, [hydrated, entries, durationSec, mode, removeWinner, seed]);

  useEffect(() => {
    if (!hydrated) return;
    saveMuted(muted);
    sfx.setMuted(muted);
  }, [hydrated, muted]);

  /* ------------------------------------------------------------------ */
  /* Derived values                                                      */
  /* ------------------------------------------------------------------ */

  const activePresetId = useMemo(() => {
    const names = entries.map((entry) => entry.name);
    const preset = QUICK_PRESETS.find(
      (candidate) =>
        candidate.names.length === names.length && candidate.names.every((name, index) => name === names[index]),
    );
    return preset?.id ?? null;
  }, [entries]);

  const statusMeta = STATUS_META[status];

  const idleHint = !hydrated
    ? 'Đang vào chuồng bò...'
    : entries.length < MIN_COWS
      ? 'Thêm ít nhất 2 chú bò để mở đường đua nhé!'
      : 'Sẵn sàng chưa? Bấm Bắt đầu đua để ỤM BÒ thôi! 🐄💨';

  const canReplay = entries.length >= MIN_COWS;
  const canRemoveAndContinue = results
    ? entries.filter((entry) => entry.id !== results.winner.cowId).length >= MIN_COWS
    : false;
  const replayDisabledReason = canReplay
    ? null
    : 'Chỉ còn dưới 2 chú bò trong danh sách — đóng bảng rồi thêm bò mới để đua tiếp nhé!';
  const removeDisabledReason = canRemoveAndContinue
    ? null
    : 'Sau khi loại quán quân sẽ còn dưới 2 chú bò — không đủ để đua tiếp. Đóng bảng rồi thêm bò mới nhé!';

  /* ------------------------------------------------------------------ */
  /* Handlers: setup                                                     */
  /* ------------------------------------------------------------------ */

  const handleTextChange = (raw: string) => {
    if (locked) return;
    const nextEntries = reconcileEntries(entries, raw);
    setEntries(nextEntries);
    setRawText(raw);
  };

  const handleApplyPreset = (preset: QuickPreset) => {
    if (locked) return;
    const nextEntries = entriesFromNames(preset.names);
    setEntries(nextEntries);
    setRawText(entriesToText(nextEntries));
    setSeed(randomSeed());
    toast.success(`Đã nạp mẫu “${preset.label}” — ${nextEntries.length} chú bò vào chuồng, sẵn sàng đua thôi! 🐄`);
  };

  const handleDurationChange = (value: RaceDuration) => {
    if (locked) return;
    setDurationSec(value);
  };

  const handleModeChange = (value: RaceMode) => {
    if (locked) return;
    setMode(value);
  };

  const handleRemoveWinnerChange = (value: boolean) => {
    if (!locked) setRemoveWinner(value);
  };

  const handleShuffle = () => {
    if (locked) return;
    if (entries.length < MIN_COWS) return;
    const shuffled = shuffleEntries(entries);
    setEntries(shuffled);
    setRawText(entriesToText(shuffled));
    setSeed(randomSeed());
    toast.success('Đã xào lại danh sách! Các chú bò đã đổi thứ tự xuất phát nhé 🌀');
  };

  /* ------------------------------------------------------------------ */
  /* Handlers: race lifecycle                                            */
  /* ------------------------------------------------------------------ */

  const handleStartRace = () => {
    if (locked) return;
    if (entries.length < MIN_COWS) {
      toast.error(`Cần ít nhất ${MIN_COWS} chú bò để mở đường đua nhé!`);
      return;
    }
    if (entries.length > MAX_COWS) {
      toast.error(`Tối đa ${MAX_COWS} chú bò cho mượt nhé!`);
      return;
    }

    setWinnerOpen(false);
    setResults(null);
    sfx.unlock();

    const nextRunId = runIdRef.current + 1;
    runIdRef.current = nextRunId;
    const config: RaceSetupSnapshot = {
      entries: entries.map((entry) => ({ ...entry })),
      seed,
      durationSec,
      mode,
    };
    setActiveRace({ runId: nextRunId, config });
    setStatus('countdown');
    scrollToArenaOnMobile();
  };

  const handleGo = () => {
    setStatus((current) => (current === 'countdown' ? 'racing' : current));
  };

  const handleRaceFinish = (raceResults: RaceResults) => {
    const race = activeRace;
    if (!race) return;
    if (processedRunRef.current === race.runId) return;
    processedRunRef.current = race.runId;

    setResults(raceResults);
    setStatus('finished');

    if (removeWinner) {
      const remaining = entries.filter((entry) => entry.id !== raceResults.winner.cowId);
      if (remaining.length !== entries.length) {
        setEntries(remaining);
        setRawText(entriesToText(remaining));
      }
    }
    setSeed(randomSeed());
    setWinnerOpen(true);
    sfx.victory();
  };

  const handleWinnerOpenChange = (open: boolean) => {
    if (open) {
      setWinnerOpen(true);
      return;
    }
    setWinnerOpen(false);
    if (status === 'finished') {
      setStatus('idle');
      setActiveRace(null);
      setResults(null);
    }
  };

  const launchNextRace = (nextEntries: CowEntry[]) => {
    if (nextEntries.length < MIN_COWS) {
      toast.error(`Cần ít nhất ${MIN_COWS} chú bò để đua tiếp nhé!`);
      return;
    }
    sfx.unlock();
    let nextSeed = seed;
    if (activeRace && nextSeed === activeRace.config.seed) nextSeed = randomSeed();
    if (nextSeed !== seed) setSeed(nextSeed);
    setWinnerOpen(false);
    setResults(null);

    const nextRunId = runIdRef.current + 1;
    runIdRef.current = nextRunId;
    const config: RaceSetupSnapshot = {
      entries: nextEntries.map((entry) => ({ ...entry })),
      seed: nextSeed,
      durationSec,
      mode,
    };
    setActiveRace({ runId: nextRunId, config });
    setStatus('countdown');
    scrollToArenaOnMobile();
  };

  const handleReplay = () => {
    launchNextRace(entries);
  };

  const handleRemoveAndContinue = () => {
    const winnerId = results?.winner.cowId;
    if (!winnerId) return;
    const nextEntries = entries.filter((entry) => entry.id !== winnerId);
    if (nextEntries.length !== entries.length) {
      setEntries(nextEntries);
      setRawText(entriesToText(nextEntries));
    }
    launchNextRace(nextEntries);
  };

  /* ------------------------------------------------------------------ */
  /* Handlers: mute                                                      */
  /* ------------------------------------------------------------------ */

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    sfx.setMuted(next);
    if (!next) {
      sfx.unlock();
      sfx.bellClink();
      toast.success('Đã bật âm thanh — nghe tiếng bò rống cho có không khí nhé! 🔔');
    } else {
      toast('Đã tắt âm thanh 🔇');
    }
  };

  const handleCreateRoom = () => {
    if (!roomConfigured) {
      toast.error('Phòng xem chung đang tạm tắt — chơi tạm một màn hình bên dưới nhé!');
      return;
    }
    const roomId = generateRoomId();
    const hostId = generateHostSecret();
    saveHostSecret(roomId, hostId);
    // Full navigation so static hosts (Cloudflare Pages `/room/*` rewrite) and
    // dev rewrites both land on /room/<id> with the room id in the URL.
    window.location.assign(`/room/${roomId}`);
  };

  const mobileStartLabel =
    status === 'countdown'
      ? 'Chuẩn bị ỤM BÒ...'
      : status === 'racing'
        ? 'Bò đang phi...'
        : status === 'finished'
          ? 'Đã về đích!'
          : 'Bắt đầu đua!';

  const setupPanelProps = {
    rawText,
    entryCount: entries.length,
    durationSec,
    mode,
    removeWinner,
    locked,
    status,
    activePresetId,
    onTextChange: handleTextChange,
    onApplyPreset: handleApplyPreset,
    onDurationChange: handleDurationChange,
    onModeChange: handleModeChange,
    onRemoveWinnerChange: handleRemoveWinnerChange,
    onShuffle: handleShuffle,
    onStart: handleStartRace,
  };

  /* ------------------------------------------------------------------ */
  /* Render                                                              */
  /* ------------------------------------------------------------------ */

  return (
    <div className="pasture-dots relative min-h-screen overflow-x-hidden">
      {/* Playful background blobs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 size-80 rounded-full bg-[#ffe27a]/35 blur-3xl" />
        <div className="absolute top-40 -right-28 size-96 rounded-full bg-[#b8f0c0]/45 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-96 rounded-full bg-[#ffd0dc]/30 blur-3xl" />
      </div>

      <main className="relative mx-auto w-full max-w-[1420px] px-4 pt-4 pb-24 sm:px-6 lg:px-8 lg:pt-2.5 lg:pb-3">
        {topNotice}
        <AppHeader muted={muted} onToggleMute={handleToggleMute}>
          {showRoomCta && (
            <Hint
              content={
                roomConfigured
                  ? 'Mở phòng xem chung rồi gửi link mời hội bạn vào cổ vũ nhé!'
                  : 'Phòng xem chung đang tạm tắt — chơi tạm một màn hình bên dưới nhé!'
              }
              className="hidden lg:block"
            >
              <Button
                type="button"
                variant={roomConfigured ? 'accent' : 'secondary'}
                disabled={!roomConfigured}
                onClick={handleCreateRoom}
                className="h-10 rounded-xl px-4 text-sm"
              >
                <Plus className="size-4" />
                Tạo phòng đua mới
              </Button>
            </Hint>
          )}
        </AppHeader>

        {showRoomCta && (
          <>
            <button
              type="button"
              onClick={() => setRoomInfoOpen(true)}
              className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full border-2 border-[#f0c18a] bg-gradient-to-r from-[#ffd66b] to-[#ff9a62] px-4 py-3 text-sm font-extrabold text-[#4a2508] shadow-[0_6px_0_#d9854b] active:translate-y-0.5 active:shadow-[0_4px_0_#d9854b] lg:hidden"
            >
              <Users className="size-4" />
              Xem chung
            </button>

            <Dialog open={roomInfoOpen} onOpenChange={setRoomInfoOpen}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 font-display text-xl font-extrabold text-brand-brown">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#d4efff] text-[#1b6fa8] shadow-[0_3px_0_#a6d5f2]">
                      <Users className="size-4" />
                    </span>
                    Xem chung trực tuyến
                  </DialogTitle>
                  <DialogDescription className="text-[13px] font-semibold text-muted-foreground">
                    Mời cả quán xem chung một cuộc đua!
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-3 px-6 py-4 text-[13px] font-semibold leading-relaxed text-brand-brown-soft">
                  <p>
                    Mở phòng, gửi link cho hội bạn rồi cùng hồi hộp đếm ngược 3… 2… 1… và cổ vũ cho chú bò cưng về đích!
                  </p>
                  <p>Chỉ chủ phòng bấm bắt đầu, cả quán cứ thong thả xem chung một cuộc đua thật vui.</p>
                  {!roomConfigured && (
                    <p className="rounded-2xl border-2 border-dashed border-[#e6cfa5] bg-[#fffaf0] px-3 py-2 text-xs">
                      Phòng xem chung đang tạm tắt — bạn vẫn chơi vui một màn hình bên dưới nhé!
                    </p>
                  )}
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant={roomConfigured ? 'accent' : 'secondary'}
                    disabled={!roomConfigured}
                    onClick={() => {
                      setRoomInfoOpen(false);
                      handleCreateRoom();
                    }}
                    className="h-11 w-full rounded-xl text-sm"
                  >
                    <Plus className="size-4" />
                    Tạo phòng đua mới
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRoomInfoOpen(false)}
                    className="h-11 w-full rounded-xl text-sm"
                  >
                    Đóng
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}

        {/* Main grid */}
        <section className="grid items-start gap-4 lg:grid-cols-[minmax(320px,350px)_minmax(0,1fr)] lg:gap-4 xl:grid-cols-[390px_minmax(0,1fr)] xl:gap-5">
          <div className="order-2 hidden min-w-0 lg:order-1 lg:block">
            <SetupPanel {...setupPanelProps} />
          </div>

          <div ref={arenaRef} className="order-1 min-w-0 space-y-4 lg:order-2 lg:space-y-3">
            {/* Race arena card */}
            <Card className="-mx-4 overflow-hidden rounded-none border-x-0 border-y-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker sm:mx-0 sm:rounded-3xl sm:border-x-2">
              <CardHeader className="border-b border-dashed border-[#ecd9b8] bg-gradient-to-r from-[#eaf7ff] via-[#f7fcff] to-[#fffdf8] px-4 py-2.5 sm:pb-4 lg:px-4 lg:py-2.5 lg:pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2 lg:gap-2">
                  <div className="min-w-0">
                    <CardTitle className="flex items-center gap-2 text-lg lg:text-lg">
                      <span className="grid size-7 place-items-center rounded-lg bg-[#cfefff] text-[#1b6fa8] shadow-[0_3px_0_#a6d5f2] lg:size-7 lg:rounded-lg">
                        <Flag className="size-4" />
                      </span>
                      Sân vận động ỤM BÒ
                    </CardTitle>
                    <p className="mt-1 hidden max-w-2xl text-[13px] font-semibold text-muted-foreground sm:block lg:mt-0.5 lg:text-[11.5px]">
                      {statusMeta.subtitle}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={statusMeta.badge}
                      className={cn(
                        'gap-1 px-2 py-1 text-[10px] tracking-normal lg:px-2 lg:py-1 lg:text-[10px]',
                        status === 'racing' && 'animate-live-pulse',
                      )}
                    >
                      {status === 'racing' ? '🏁' : status === 'countdown' ? '⏳' : status === 'finished' ? '🏆' : '🐄'}
                      {statusMeta.label}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0 sm:p-2.5 lg:p-2">
                <div className="[&_.race-stage]:aspect-[3/2] sm:[&_.race-stage]:aspect-video">
                  <RaceCanvas
                    entries={entries}
                    seed={seed}
                    activeRace={activeRace}
                    idleHint={idleHint}
                    onGo={handleGo}
                    onFinish={handleRaceFinish}
                  />
                </div>
                <div className="mt-0 hidden flex-wrap items-center justify-between gap-1.5 px-3 py-2 text-[10.5px] font-bold text-muted-foreground sm:mt-2.5 sm:flex sm:px-1 sm:py-0 sm:text-[11px] lg:mt-1.5 lg:text-[10px]">
                  <span>
                    {mode === 'winner'
                      ? 'Chế độ: Chọn 1 người thắng — bò đầu tiên qua VỀ ĐÍCH là người thắng cuộc!'
                      : 'Chế độ: Xếp hạng toàn bộ — chờ cả đàn về đích rồi xếp hạng 1–2–3...'}
                  </span>
                  <span>
                    Thời lượng: {durationSec} giây · {entries.length} chú bò
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Mobile-only action row: settings popup + start */}
            <div className="flex items-center gap-2 lg:hidden">
              <Button
                type="button"
                variant="outline"
                disabled={locked}
                onClick={() => setSetupOpen(true)}
                className="h-12 shrink-0 rounded-2xl border-2 px-4 text-sm font-extrabold"
              >
                <Settings2 className="size-4" />
                Thiết lập
              </Button>
              <Button
                type="button"
                variant="default"
                disabled={locked || entries.length < MIN_COWS}
                onClick={handleStartRace}
                className="h-12 flex-1 rounded-2xl text-base tracking-tight"
              >
                {status === 'idle' ? <Play className="size-4 fill-current" /> : <Sparkles className="size-4" />}
                {mobileStartLabel}
              </Button>
            </div>
          </div>
        </section>

        {/* Mobile setup popup */}
        <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
          <DialogContent
            className="max-w-[430px] gap-2 overflow-hidden border-0 bg-transparent p-0 shadow-none"
            showCloseButton={false}
          >
            <DialogTitle className="sr-only">Thiết lập đường đua</DialogTitle>
            <div className="pretty-scroll max-h-[80vh] overflow-y-auto rounded-3xl">
              <SetupPanel
                {...setupPanelProps}
                idPrefix="mobile-"
                onStart={() => {
                  setSetupOpen(false);
                  handleStartRace();
                }}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSetupOpen(false)}
              className="h-11 w-full rounded-2xl border-2 bg-white text-sm font-extrabold"
            >
              Đóng
            </Button>
          </DialogContent>
        </Dialog>
      </main>

      <WinnerDialog
        open={winnerOpen}
        onOpenChange={handleWinnerOpenChange}
        results={results}
        canReplay={canReplay}
        replayDisabledReason={replayDisabledReason}
        canRemoveAndContinue={canRemoveAndContinue}
        removeDisabledReason={removeDisabledReason}
        onReplay={handleReplay}
        onRemoveAndContinue={handleRemoveAndContinue}
      />
    </div>
  );
}

