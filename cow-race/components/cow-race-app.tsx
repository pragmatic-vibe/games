'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Flag, Link2, Plus, Sparkles, Users } from 'lucide-react';
import { toast } from 'sonner';

import { AppHeader } from '@/components/app-header';
import { Hint } from '@/components/hint';
import { RaceCanvas } from '@/components/race-canvas';
import { SetupPanel } from '@/components/setup-panel';
import { ShareDialog } from '@/components/share-dialog';
import { WinnerDialog } from '@/components/winner-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { buildShareUrl, parseShareSearch } from '@/lib/share';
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
import { cn, copyToClipboard, randomSeed } from '@/lib/utils';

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
    text: 'Xem cả đàn cán đích, nhận bục vinh quang và gửi link chia sẻ để hội bạn mở đúng kịch bản.',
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
  const [fromShareLink, setFromShareLink] = useState(false);

  const [status, setStatus] = useState<RaceStatus>('idle');
  const [activeRace, setActiveRace] = useState<ActiveRace | null>(null);
  const [results, setResults] = useState<RaceResults | null>(null);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareCopied, setShareCopied] = useState(false);
  const [winnerOpen, setWinnerOpen] = useState(false);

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

    const shared = parseShareSearch(window.location.search);
    if (shared) {
      const sharedEntries = entriesFromNames(shared.names);
      setEntries(sharedEntries);
      setRawText(entriesToText(sharedEntries));
      setSeed(shared.seed);
      setDurationSec(shared.durationSec);
      setMode(shared.mode);
      setRemoveWinner(stored?.removeWinner ?? false);
      setFromShareLink(true);
      toast.success(
        `Đã nạp đường đua chia sẻ! Cùng danh sách + mã may mắn #${shared.seed} — bấm Bắt đầu đua để xem đúng kịch bản nhé 🐄`,
        { duration: 6000 },
      );
    } else if (stored) {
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

  const displaySeed = activeRace?.config.seed ?? seed;
  const statusMeta = STATUS_META[status];
  const statusSubtitle =
    status === 'idle' && fromShareLink
      ? `Đang xem đường đua từ link chia sẻ với mã may mắn #${seed} — cứ bấm Bắt đầu đua để xem đúng kịch bản nhé!`
      : statusMeta.subtitle;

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
    setFromShareLink(false);
  };

  const handleApplyPreset = (preset: QuickPreset) => {
    if (locked) return;
    const nextEntries = entriesFromNames(preset.names);
    setEntries(nextEntries);
    setRawText(entriesToText(nextEntries));
    setSeed(randomSeed());
    setFromShareLink(false);
    toast.success(`Đã nạp mẫu “${preset.label}” — ${nextEntries.length} chú bò vào chuồng, sẵn sàng đua thôi! 🐄`);
  };

  const handleDurationChange = (value: RaceDuration) => {
    if (locked) return;
    setDurationSec(value);
    setFromShareLink(false);
  };

  const handleModeChange = (value: RaceMode) => {
    if (locked) return;
    setMode(value);
    setFromShareLink(false);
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
    setFromShareLink(false);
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

    setShareOpen(false);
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
    setFromShareLink(false);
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
  /* Handlers: share & mute                                              */
  /* ------------------------------------------------------------------ */

  const handleOpenShare = async () => {
    if (locked) return;
    if (entries.length < MIN_COWS) {
      toast.error(`Cần ít nhất ${MIN_COWS} chú bò trước khi tạo link chia sẻ nhé!`);
      return;
    }
    const originPath = `${window.location.origin}${window.location.pathname}`;
    const url = buildShareUrl(originPath, { entries, seed, durationSec, mode });
    setShareUrl(url);
    setShareCopied(false);
    setShareOpen(true);
    const copied = await copyToClipboard(url);
    if (copied) {
      setShareCopied(true);
      toast.success('Đã tạo & sao chép link chia sẻ! Gửi cho hội bạn liền nhé 🔗');
      window.setTimeout(() => setShareCopied(false), 2600);
    } else {
      toast('Đã tạo link chia sẻ — bấm “Sao chép link” để chép nhé!');
    }
  };

  const handleCopyShare = async () => {
    if (!shareUrl) return;
    const copied = await copyToClipboard(shareUrl);
    if (copied) {
      setShareCopied(true);
      toast.success('Đã sao chép link chia sẻ! 🔗');
      window.setTimeout(() => setShareCopied(false), 2600);
    } else {
      toast.error('Không sao chép tự động được — bạn chọn link rồi sao chép thủ công nhé!');
    }
  };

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
      toast.error('Chưa cấu hình Supabase Realtime — làm theo hướng dẫn trong thông báo phía trên nhé!');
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

      <main className="relative mx-auto w-full max-w-[1420px] px-4 pt-5 pb-14 sm:px-6 lg:px-8">
        {topNotice}
        <AppHeader muted={muted} onToggleMute={handleToggleMute}>
          <div className="hidden flex-wrap items-center gap-1.5 lg:flex">
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#ecd9b8] bg-white/75 px-3 py-1.5 text-[11px] font-extrabold text-brand-brown-soft">
              <Sparkles className="size-3.5 text-[#d97706]" /> Không cần đăng nhập
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#ecd9b8] bg-white/75 px-3 py-1.5 text-[11px] font-extrabold text-brand-brown-soft">
              💾 Tự lưu trên máy
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#ecd9b8] bg-white/75 px-3 py-1.5 text-[11px] font-extrabold text-brand-brown-soft">
              <Link2 className="size-3.5 text-[#2f7fe0]" /> Chia sẻ 1 chạm
            </span>
          </div>
        </AppHeader>

        {/* Watch-party CTA */}
        {showRoomCta && (
          <section className="mb-6 overflow-hidden rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] shadow-sticker">
            <div className="relative flex flex-col gap-4 bg-gradient-to-r from-[#e6f6ff] via-[#fff8e6] to-[#ffe7cf] px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <Badge variant="sky" className="mb-2 gap-1 px-2.5 py-1 text-[10.5px] tracking-normal">
                  <Users className="size-3" /> Xem chung trực tuyến
                </Badge>
                <h2 className="font-display text-2xl leading-tight font-extrabold text-brand-brown sm:text-[1.7rem]">
                  Mời cả quán xem chung một cuộc đua!
                </h2>
                <p className="mt-1.5 max-w-2xl text-[13px] font-semibold leading-relaxed text-muted-foreground">
                  Tạo phòng, gửi link cho bạn bè — chỉ chủ phòng bấm bắt đầu, ai cũng thấy đúng một kịch bản và cùng đếm
                  ngược 3-2-1. Khách vào phòng chỉ cần theo dõi và cổ vũ cho chú bò cưng — mọi thứ tự đồng bộ!
                </p>
                {!roomConfigured && (
                  <div className="mt-3 rounded-2xl border-2 border-dashed border-[#e6cfa5] bg-[#fffaf0] px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-brand-brown-soft">
                    <span className="font-extrabold text-[#8a4f0d]">Chế độ xem chung chưa được bật.</span> Thêm{' '}
                    <code className="rounded bg-[#fff0d2] px-1 py-0.5 font-mono text-[11px] font-bold text-[#8a4f0d]">
                      NEXT_PUBLIC_SUPABASE_URL
                    </code>{' '}
                    và{' '}
                    <code className="rounded bg-[#fff0d2] px-1 py-0.5 font-mono text-[11px] font-bold text-[#8a4f0d]">
                      NEXT_PUBLIC_SUPABASE_ANON_KEY
                    </code>{' '}
                    vào <code className="font-mono text-[11px] font-bold">.env.local</code> rồi khởi động lại dev server để tạo
                    phòng đua mới. Hiện bạn vẫn chơi vui ở chế độ một màn hình bên dưới nhé!
                  </div>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-start lg:items-end">
                <Hint
                  content={
                    roomConfigured
                      ? 'Tạo phòng xem chung, lưu mã chủ phòng riêng tư trên máy này rồi đưa bạn vào /room/[mã phòng]'
                      : 'Cần cấu hình Supabase Realtime trước khi tạo phòng xem chung — xem hướng dẫn bên cạnh nhé!'
                  }
                  className="block"
                >
                  <Button
                    type="button"
                    variant={roomConfigured ? 'accent' : 'secondary'}
                    size="lg"
                    disabled={!roomConfigured}
                    onClick={handleCreateRoom}
                    className="h-12 w-full rounded-2xl px-5 text-[15px] sm:w-auto"
                  >
                    <Plus className="size-5" />
                    Tạo phòng đua mới
                  </Button>
                </Hint>
                {roomConfigured && (
                  <p className="text-center text-[11px] font-bold text-muted-foreground sm:text-left lg:text-right">
                    Link mời tự động — mã chủ phòng lưu riêng trên máy bạn 🔒
                  </p>
                )}
              </div>
            </div>
          </section>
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
              onShare={handleOpenShare}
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
                    <p className="mt-1.5 max-w-2xl text-[13px] font-semibold text-muted-foreground">{statusSubtitle}</p>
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
                    <SeedBadge seed={displaySeed} fromShareLink={fromShareLink && status === 'idle'} />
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
          <p>Mọi dữ liệu được lưu ngay trên trình duyệt của bạn. Chúc cả quán ỤM BÒ thật vui! 🐄💨</p>
        </footer>
      </main>

      <ShareDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        shareUrl={shareUrl}
        seed={seed}
        copied={shareCopied}
        onCopy={handleCopyShare}
      />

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

/** Seed badge with a friendly tooltip; kept local to avoid prop drilling. */
function SeedBadge({ seed, fromShareLink }: { seed: number; fromShareLink: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Hint
        content="Cùng danh sách + cùng mã may mắn này là ra đúng một kịch bản đua, dù mở trên máy nào. Link chia sẻ sẽ tự kèm mã này luôn!"
        side="bottom"
      >
        <Badge variant="outline" className="gap-1 px-2.5 py-1.5 text-[10.5px] tracking-normal tabular-nums">
          <Sparkles className="size-3 text-[#d97706]" /> Mã may mắn #{seed}
        </Badge>
      </Hint>
      {fromShareLink && (
        <Badge variant="sky" className="gap-1 px-2.5 py-1.5 text-[10.5px] tracking-normal">
          <Link2 className="size-3" /> Từ link chia sẻ
        </Badge>
      )}
    </span>
  );
}
