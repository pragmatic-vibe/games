'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Flag, Plus, Users } from 'lucide-react';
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

const QUICK_GUIDE = [
  {
    step: '1',
    emoji: '📝',
    title: 'Nhập danh sách',
    text: 'Mỗi dòng một người chơi hoặc một lựa chọn — hoặc bấm thử một mẫu nhanh cho lẹ.',
  },
  {
    step: '2',
    emoji: '🎛️',
    title: 'Chọn luật chơi',
    text: 'Thời lượng 10 / 20 / 35 giây, chọn 1 người thắng hay xếp hạng cả đàn, có thể loại quán quân ván sau.',
  },
  {
    step: '3',
    emoji: '🐄',
    title: 'Bấm ỤM BÒ!',
    text: 'Xem cả đàn cán đích, nhận bục vinh quang rực rỡ và chúc mừng quán quân!',
  },
];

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

  const didHydrateRef = useRef(false);
  const runIdRef = useRef(0);
  const processedRunRef = useRef<number | null>(null);

  const locked = status !== 'idle';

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

      <main className="relative mx-auto w-full max-w-[1420px] px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-14">
        {topNotice}
        <AppHeader muted={muted} onToggleMute={handleToggleMute} />

        {/* Watch-party CTA — compact bar on desktop, popup trigger on mobile */}
        {showRoomCta && (
          <section className="mb-4 hidden overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker lg:block">
            <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-[#e6f6ff] via-[#fff8e6] to-[#ffe7cf] px-5 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#d4efff] text-[#1b6fa8] shadow-[0_3px_0_#a6d5f2]">
                  <Users className="size-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg leading-tight font-extrabold text-brand-brown">
                    Mời cả quán xem chung một cuộc đua!
                  </h2>
                  <p className="truncate text-xs font-semibold text-muted-foreground">
                    Mở phòng, gửi link cho hội bạn — cùng đếm ngược 3… 2… 1… và cổ vũ cho chú bò cưng về đích!
                  </p>
                </div>
              </div>
              <Hint
                content={
                  roomConfigured
                    ? 'Mở phòng xem chung rồi gửi link mời hội bạn vào cổ vũ nhé!'
                    : 'Phòng xem chung đang tạm tắt — chơi tạm một màn hình bên dưới nhé!'
                }
                className="block"
              >
                <Button
                  type="button"
                  variant={roomConfigured ? 'accent' : 'secondary'}
                  disabled={!roomConfigured}
                  onClick={handleCreateRoom}
                  className="h-10 shrink-0 rounded-xl px-4 text-sm"
                >
                  <Plus className="size-4" />
                  Tạo phòng đua mới
                </Button>
              </Hint>
            </div>
            {!roomConfigured && (
              <p className="border-t border-[#ecd9b8] bg-[#fffaf0] px-5 py-2 text-[11.5px] font-semibold text-brand-brown-soft">
                Phòng xem chung đang tạm tắt — bạn vẫn chơi vui một màn hình bên dưới nhé!
              </p>
            )}
          </section>
        )}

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
        <section className="grid items-start gap-5 lg:grid-cols-[minmax(350px,410px)_minmax(0,1fr)] xl:grid-cols-[430px_minmax(0,1fr)] xl:gap-6">
          <div className="min-w-0">
            <SetupPanel
              rawText={rawText}
              entryCount={entries.length}
              durationSec={durationSec}
              mode={mode}
              removeWinner={removeWinner}
              locked={locked}
              status={status}
              activePresetId={activePresetId}
              onTextChange={handleTextChange}
              onApplyPreset={handleApplyPreset}
              onDurationChange={handleDurationChange}
              onModeChange={handleModeChange}
              onRemoveWinnerChange={handleRemoveWinnerChange}
              onShuffle={handleShuffle}
              onStart={handleStartRace}
            />
          </div>

          <div className="min-w-0 space-y-5">
            {/* Race arena card */}
            <Card className="overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker">
              <CardHeader className="border-b border-dashed border-[#ecd9b8] bg-gradient-to-r from-[#eaf7ff] via-[#f7fcff] to-[#fffdf8] pb-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="flex items-center gap-2 text-2xl">
                      <span className="grid size-9 place-items-center rounded-xl bg-[#cfefff] text-[#1b6fa8] shadow-[0_3px_0_#a6d5f2]">
                        <Flag className="size-5" />
                      </span>
                      Sân vận động ỤM BÒ
                    </CardTitle>
                    <p className="mt-1.5 max-w-2xl text-[13px] font-semibold text-muted-foreground">{statusMeta.subtitle}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge
                      variant={statusMeta.badge}
                      className={cn(
                        'gap-1 px-2.5 py-1.5 text-[10.5px] tracking-normal',
                        status === 'racing' && 'animate-live-pulse',
                      )}
                    >
                      {status === 'racing' ? '🏁' : status === 'countdown' ? '⏳' : status === 'finished' ? '🏆' : '🐄'}
                      {statusMeta.label}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-2.5 sm:p-3.5">
                <RaceCanvas
                  entries={entries}
                  seed={seed}
                  activeRace={activeRace}
                  idleHint={idleHint}
                  onGo={handleGo}
                  onFinish={handleRaceFinish}
                />
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 px-1 text-[11px] font-bold text-muted-foreground">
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

            {/* Quick guide */}
            <div className="grid gap-2.5 sm:grid-cols-3">
              {QUICK_GUIDE.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border-2 border-dashed border-[#e6cfa5] bg-[#fffaf0]/85 px-3.5 py-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-sm shadow-[0_2px_0_#e6cfa5]">
                      {item.emoji}
                    </span>
                    <p className="text-[13px] font-extrabold text-brand-brown">
                      <span className="text-[#b45309]">{item.step}.</span> {item.title}
                    </p>
                  </div>
                  <p className="mt-1.5 text-[11.5px] font-semibold leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <footer className="mt-10 space-y-1 text-center text-[11.5px] font-semibold text-muted-foreground">
          <p>
            Đua Bò ỤM BÒ chỉ để chọn lựa vui vẻ cùng hội bạn — không thu phí, không quảng cáo 💚
          </p>
          <p>Chúc cả quán ỤM BÒ thật vui! 🐄💨</p>
        </footer>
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

