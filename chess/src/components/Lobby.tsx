'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  Clock,
  Globe2,
  Hash,
  Keyboard,
  Link2,
  MonitorSmartphone,
  Sparkles,
  Users,
} from 'lucide-react';

import { BrandMark } from '@/components/RoomHeader';
import { SoundToggle } from '@/components/SoundToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getGameMetadata } from '@/core/game-registry';
import { generateRoomCode, extractRoomCode, isSupabaseConfigured, isValidRoomCode } from '@/core/room-sync';
import { sfx } from '@/core/sound';
import { describeTurnSeconds } from '@/core/timer';
import {
  buildRoomSearch,
  CARO_RULE_META,
  TURN_SECONDS_OPTIONS,
  type CaroRule,
  type CaroSize,
  type GameId,
  type RoomConfig,
  type RoomMode,
  type TurnSeconds,
} from '@/core/types';
import { cn } from '@/core/utils';

const GAME_OPTIONS: Array<{ id: GameId; meta: string; accent: string }> = [
  { id: 'caro', meta: 'Gomoku · 2 luật chơi', accent: 'bg-[#f3e3c8]' },
  { id: 'chess', meta: 'Cờ vua chuẩn quốc tế', accent: 'bg-[#e3efe9]' },
];

function GameMark({ gameId, small = false }: { gameId: GameId; small?: boolean }) {
  if (gameId === 'chess') {
    return (
      <span
        className={cn(
          'chess-glyph grid shrink-0 place-items-center rounded-2xl border border-[#cfc4b1] bg-white text-[#2c2822] shadow-[0_1px_0_rgba(255,255,255,0.8)_inset]',
          small ? 'size-10 text-2xl' : 'size-12 text-3xl',
        )}
        aria-hidden="true"
      >
        ♞
      </span>
    );
  }
  return (
    <span
      className={cn(
        'relative grid shrink-0 place-items-center rounded-2xl border border-[#d8c5a5] bg-[#f5e8d2] shadow-[0_1px_0_rgba(255,255,255,0.8)_inset]',
        small ? 'size-10' : 'size-12',
      )}
      aria-hidden="true"
    >
      <span
        className={cn(
          'rounded-full border border-black/40 bg-[radial-gradient(circle_at_32%_28%,#66635c,#23221f_60%,#0e0e0d)] shadow-sm',
          small ? 'size-4.5 translate-x-1.5 -translate-y-1' : 'size-5 translate-x-2 -translate-y-1',
        )}
      />
      <span
        className={cn(
          'rounded-full border border-[#b8ad98] bg-[radial-gradient(circle_at_32%_28%,#ffffff,#f4efe4_60%,#d6cdbb)] shadow-sm',
          small ? 'size-4.5 -translate-x-1.5 translate-y-1' : 'size-5 -translate-x-2 translate-y-1',
        )}
      />
    </span>
  );
}

const MINI_CARO: Array<'b' | 'w' | ''> = [
  '', 'b', '', '', '',
  '', 'w', 'b', '', '',
  '', '', 'w', 'b', '',
  '', '', '', 'w', '',
  '', '', 'b', '', 'w',
];

const MINI_CHESS: Array<{ cell: 'light' | 'dark'; piece?: string; white?: boolean }> = [
  { cell: 'light', piece: '♜' }, { cell: 'dark' }, { cell: 'light' }, { cell: 'dark', piece: '♚', white: false },
  { cell: 'dark', piece: '♟', white: false }, { cell: 'light' }, { cell: 'dark', piece: '♞', white: true }, { cell: 'light' },
  { cell: 'light' }, { cell: 'dark', piece: '♟', white: false }, { cell: 'light' }, { cell: 'dark' },
  { cell: 'dark' }, { cell: 'light', piece: '♘', white: true }, { cell: 'dark' }, { cell: 'light', piece: '♔', white: true },
];

export function Lobby() {
  const router = useRouter();
  const [gameId, setGameId] = useState<GameId>('caro');
  const [mode, setMode] = useState<RoomMode>('online');
  const [caroRule, setCaroRule] = useState<CaroRule>('freestyle');
  const [caroSize, setCaroSize] = useState<CaroSize>(15);
  const [turnSeconds, setTurnSeconds] = useState<TurnSeconds>(0);
  const [joinInput, setJoinInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);

  const selectedMeta = getGameMetadata(gameId);
  const onlineReady = isSupabaseConfigured();

  const config: RoomConfig = { gameId, caroRule, caroSize, turnSeconds };

  const startGame = () => {
    sfx.unlock();
    sfx.click();
    const search =
      mode === 'online'
        ? buildRoomSearch(config, { roomId: generateRoomCode() })
        : buildRoomSearch(config, { mode: 'local' });
    router.push(`/room?${search}`);
  };

  const handleJoin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = extractRoomCode(joinInput);
    if (!isValidRoomCode(code)) {
      setJoinError('Mã phòng hoặc link mời chưa đúng. Mã phòng gồm 3–24 chữ thường, số hoặc dấu gạch nối.');
      sfx.error();
      return;
    }
    setJoinError(null);
    sfx.unlock();
    sfx.click();
    router.push(`/room?${buildRoomSearch(config, { roomId: code })}`);
  };

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="inline-flex items-center gap-2.5">
          <BrandMark />
          <span>
            <span className="font-display block text-xl leading-none font-semibold tracking-[-0.01em] text-foreground">
              Bàn Cờ
            </span>
            <span className="mt-1 block text-[9.5px] font-bold tracking-[0.2em] text-muted-foreground uppercase">
              Caro &amp; Cờ Vua
            </span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="hidden gap-1.5 px-3 py-1.5 tracking-normal normal-case sm:inline-flex">
            <Sparkles className="size-3 text-accent" /> 2 người · 1 link mời
          </Badge>
          <SoundToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 pt-8 pb-12 sm:px-6 sm:pt-12 lg:pt-14">
        {/* Hero */}
        <section className="grid items-center gap-9 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-12">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e4dccd] bg-white/65 px-3 py-1.5 text-[11px] font-bold tracking-wide text-[#7a5324]">
              <span className="size-1.5 rounded-full bg-accent" />
              Caro &amp; Cờ Vua · Dành cho hai người
            </span>
            <h1 className="font-display mt-4 text-[2.45rem] leading-[1.06] font-semibold tracking-[-0.025em] text-foreground sm:text-5xl lg:text-[3.45rem]">
              Một bàn cờ gọn nhẹ
              <br />
              cho những ván đấu
              <span className="relative ml-2 inline-block italic text-primary">
                thật căng
                <svg
                  viewBox="0 0 160 12"
                  className="absolute -bottom-1 left-0 h-2.5 w-full text-accent/70"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M2 8.5C38 3.5 92 3 158 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-relaxed font-medium text-muted-foreground sm:text-base">
              Tạo phòng bằng một cú bấm, gửi link cho đối thủ và bắt đầu. Nước đi đồng bộ tức thì qua
              Supabase Realtime, có đồng hồ, hoàn tác, cầu hòa, đổi bàn giữa chừng và cả reaction cho
              khán giả ngồi xem.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] font-semibold text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> Không cần đăng ký
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> Chơi được trên điện thoại
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" /> Có chế độ chung một máy
              </span>
            </div>
          </div>

          {/* Decorative board vignette */}
          <div className="relative mx-auto w-full max-w-[430px]" aria-hidden="true">
            <div className="absolute -top-6 -right-4 size-36 rounded-full bg-brand-amber-soft blur-2xl" />
            <div className="absolute -bottom-8 -left-4 size-40 rounded-full bg-brand-jade-soft blur-2xl" />
            <div className="relative rounded-[30px] border border-[#e2d9ca] bg-white/70 p-4 shadow-[0_28px_60px_-36px_rgba(70,50,22,0.5)] backdrop-blur-sm">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#e0d2bc] bg-[#f6ebd8] p-2.5">
                  <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold tracking-wide text-[#6f5636] uppercase">
                    <span>Caro</span>
                    <span className="text-primary">5 quân</span>
                  </div>
                  <div className="grid grid-cols-5 gap-[3px] rounded-xl border border-[#b89c74]/40 bg-[#d8bb90] p-1.5 shadow-inner">
                    {MINI_CARO.map((stone, index) => (
                      <span
                        key={index}
                        className={cn(
                          'relative grid aspect-square place-items-center rounded-[3px] bg-[#ecd6b2]/55',
                          stone === 'b' && 'bg-transparent',
                          stone === 'w' && 'bg-transparent',
                        )}
                      >
                        {stone === 'b' && (
                          <span className="size-[78%] rounded-full border border-black/40 bg-[radial-gradient(circle_at_32%_28%,#66635c,#252421_58%,#0d0d0c)] shadow-sm" />
                        )}
                        {stone === 'w' && (
                          <span className="size-[78%] rounded-full border border-[#b8ad98] bg-[radial-gradient(circle_at_32%_28%,#fff,#f3eee3_58%,#d4cab6)] shadow-sm" />
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-6 rounded-2xl border border-[#d6e1db] bg-[#eff6f2] p-2.5">
                  <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold tracking-wide text-[#3a5c50] uppercase">
                    <span>Cờ vua</span>
                    <span>♞</span>
                  </div>
                  <div className="grid grid-cols-4 overflow-hidden rounded-xl border border-[#8c7a60]/40">
                    {MINI_CHESS.map((item, index) => (
                      <span
                        key={index}
                        className={cn(
                          'grid aspect-square place-items-center text-[clamp(1rem,4vw,1.5rem)] leading-none',
                          item.cell === 'light' ? 'bg-[#f0e2c8]' : 'bg-[#a9855d]',
                        )}
                      >
                        {item.piece && (
                          <span
                            className={cn(
                              'chess-glyph',
                              item.white ? 'chess-piece-light' : 'chess-piece-dark',
                            )}
                          >
                            {item.piece}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-[#dfd6c6] bg-white/55 px-3.5 py-2.5 text-[11px] font-bold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-[#2f8f63]" /> Đồng bộ realtime
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" /> Có khán giả xem cùng
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" /> Có đồng hồ mỗi lượt
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Play setup */}
        <section id="play" className="mt-14 scroll-mt-6 sm:mt-18">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold tracking-[0.2em] text-accent uppercase">Bắt đầu chơi</p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-foreground sm:text-3xl">
                Chọn bàn cờ và luật chơi
              </h2>
            </div>
            <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
              Có thể đổi bàn giữa ván
            </span>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px] xl:gap-6">
            <Card className="border-[#e6dfd2]">
              <CardContent className="space-y-7 p-5 sm:p-7">
                {/* 01 — Game */}
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <span className="font-display text-[13px] font-semibold text-accent">01</span>
                    <h3 className="text-sm font-extrabold text-foreground">Chọn bàn cờ</h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {GAME_OPTIONS.map((option) => {
                      const meta = getGameMetadata(option.id);
                      const selected = gameId === option.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setGameId(option.id);
                            sfx.click();
                          }}
                          className={cn(
                            'group relative flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all',
                            selected
                              ? 'border-primary bg-brand-jade-soft/55 shadow-[0_6px_18px_-12px_rgba(47,93,78,0.55)]'
                              : 'border-[#e6dfd2] bg-white/55 hover:-translate-y-0.5 hover:border-[#c9bfae] hover:bg-white',
                          )}
                        >
                          <GameMark gameId={option.id} />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="font-display text-xl leading-none font-semibold text-foreground">
                                {meta.name}
                              </span>
                              {selected && (
                                <span className="grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                                  <Check className="size-3" />
                                </span>
                              )}
                            </span>
                            <span className="mt-1 block text-[11.5px] font-bold text-muted-foreground">
                              {meta.tagline}
                            </span>
                            <span className="mt-1.5 block text-[11.5px] leading-relaxed text-muted-foreground">
                              {option.id === 'caro'
                                ? 'Nối 5 quân kiểu Freestyle hoặc luật Chặn 2 đầu của Caro Việt.'
                                : 'Đầy đủ nhập thành, bắt tốt qua đường, phong cấp và mọi trường hợp hòa.'}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 02 — Mode */}
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <span className="font-display text-[13px] font-semibold text-accent">02</span>
                    <h3 className="text-sm font-extrabold text-foreground">Cách chơi</h3>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      aria-pressed={mode === 'online'}
                      onClick={() => setMode('online')}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all',
                        mode === 'online'
                          ? 'border-primary bg-brand-jade-soft/55 shadow-[0_6px_18px_-12px_rgba(47,93,78,0.55)]'
                          : 'border-[#e6dfd2] bg-white/55 hover:-translate-y-0.5 hover:border-[#c9bfae] hover:bg-white',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-10 shrink-0 place-items-center rounded-xl border',
                          mode === 'online'
                            ? 'border-primary/25 bg-white text-primary'
                            : 'border-[#e6dfd2] bg-white/70 text-muted-foreground',
                        )}
                      >
                        <Globe2 className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                          Chơi online
                          {mode === 'online' && <Check className="size-3.5 text-primary" />}
                        </span>
                        <span className="mt-1 block text-[11.5px] leading-relaxed text-muted-foreground">
                          Tạo phòng, gửi link mời. Mỗi người một máy, đồng bộ realtime, có khán giả xem cùng.
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={mode === 'local'}
                      onClick={() => setMode('local')}
                      className={cn(
                        'flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all',
                        mode === 'local'
                          ? 'border-primary bg-brand-jade-soft/55 shadow-[0_6px_18px_-12px_rgba(47,93,78,0.55)]'
                          : 'border-[#e6dfd2] bg-white/55 hover:-translate-y-0.5 hover:border-[#c9bfae] hover:bg-white',
                      )}
                    >
                      <span
                        className={cn(
                          'grid size-10 shrink-0 place-items-center rounded-xl border',
                          mode === 'local'
                            ? 'border-primary/25 bg-white text-primary'
                            : 'border-[#e6dfd2] bg-white/70 text-muted-foreground',
                        )}
                      >
                        <MonitorSmartphone className="size-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-sm font-extrabold text-foreground">
                          Chung một máy
                          {mode === 'local' && <Check className="size-3.5 text-primary" />}
                        </span>
                        <span className="mt-1 block text-[11.5px] leading-relaxed text-muted-foreground">
                          Pass &amp; Play: chuyền tay điện thoại / tablet, không cần mạng hay tài khoản.
                        </span>
                      </span>
                    </button>
                  </div>

                  {mode === 'online' && !onlineReady && (
                    <p className="mt-3 rounded-xl border border-[#e6cfa8] bg-[#fbf2e2] px-3.5 py-2.5 text-[11.5px] leading-relaxed font-medium text-[#7a5a36]">
                      Chưa cấu hình Supabase Realtime — phòng online vẫn chạy nhưng chỉ đồng bộ giữa các tab
                      cùng trình duyệt (chế độ dự phòng). Thêm{' '}
                      <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> và{' '}
                      <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> vào{' '}
                      <code className="font-mono">.env.local</code> để chơi giữa nhiều máy nhé.
                    </p>
                  )}
                </div>

                {/* 03 — Rules & time */}
                <div>
                  <div className="mb-3 flex items-center gap-2">
                    <span className="font-display text-[13px] font-semibold text-accent">03</span>
                    <h3 className="text-sm font-extrabold text-foreground">Luật &amp; thời gian</h3>
                  </div>

                  {gameId === 'caro' ? (
                    <div className="space-y-4">
                      <div>
                        <p className="mb-2 text-[11.5px] font-bold text-muted-foreground">Luật Caro</p>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {(Object.keys(CARO_RULE_META) as CaroRule[]).map((ruleId) => {
                            const rule = CARO_RULE_META[ruleId];
                            const active = caroRule === ruleId;
                            return (
                              <button
                                key={ruleId}
                                type="button"
                                aria-pressed={active}
                                onClick={() => setCaroRule(ruleId)}
                                className={cn(
                                  'rounded-2xl border-2 px-3.5 py-3 text-left transition-all',
                                  active
                                    ? 'border-primary/70 bg-brand-jade-soft/60'
                                    : 'border-[#e6dfd2] bg-white/55 hover:border-[#c9bfae] hover:bg-white',
                                )}
                              >
                                <span className="flex items-center justify-between gap-2">
                                  <span className="text-[13px] font-extrabold text-foreground">{rule.label}</span>
                                  <span className="text-[10px] font-bold text-accent">{rule.short}</span>
                                </span>
                                <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                                  {rule.description}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-[11.5px] font-bold text-muted-foreground">Kích thước bàn</span>
                        <div className="inline-flex rounded-xl border border-[#e3dbcd] bg-white/60 p-1">
                          {([15, 19] as CaroSize[]).map((size) => (
                            <button
                              key={size}
                              type="button"
                              aria-pressed={caroSize === size}
                              onClick={() => setCaroSize(size)}
                              className={cn(
                                'min-h-9 rounded-lg px-4 text-xs font-extrabold transition',
                                caroSize === size
                                  ? 'bg-primary text-primary-foreground shadow-[0_1px_0_0_#1d3b31]'
                                  : 'text-muted-foreground hover:text-foreground',
                              )}
                            >
                              {size} × {size}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#dde8e2] bg-[#f1f7f4] px-4 py-3.5">
                      <p className="flex items-center gap-2 text-[12.5px] font-extrabold text-[#244a3d]">
                        <span className="chess-glyph text-lg leading-none">♞</span>
                        Luật cờ vua chuẩn quốc tế
                      </p>
                      <ul className="mt-2 grid gap-1.5 text-[11.5px] leading-relaxed font-medium text-[#416253] sm:grid-cols-2">
                        {selectedMeta.rules.map((rule) => (
                          <li key={rule} className="flex items-start gap-1.5">
                            <Check className="mt-0.5 size-3 shrink-0 text-primary" />
                            <span>{rule}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-5">
                    <p className="mb-2 text-[11.5px] font-bold text-muted-foreground">Thời gian mỗi lượt</p>
                    <div className="flex flex-wrap gap-2">
                      {TURN_SECONDS_OPTIONS.map((seconds) => {
                        const active = turnSeconds === seconds;
                        return (
                          <button
                            key={seconds}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setTurnSeconds(seconds)}
                            className={cn(
                              'inline-flex min-h-10 items-center gap-1.5 rounded-xl border-2 px-3.5 text-xs font-extrabold transition-all',
                              active
                                ? 'border-primary/70 bg-brand-jade-soft/60 text-[#234a3d]'
                                : 'border-[#e6dfd2] bg-white/55 text-muted-foreground hover:border-[#c9bfae] hover:text-foreground',
                            )}
                          >
                            <Clock className="size-3.5" />
                            {seconds === 0 ? 'Không giới hạn' : `${seconds} giây`}
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-[11px] font-medium text-muted-foreground">
                      {turnSeconds === 0
                        ? 'Thong thả suy nghĩ — không tính giờ.'
                        : 'Hết giờ mỗi lượt là thua ngay. Đồng hồ chạy lại mỗi khi đổi lượt.'}
                    </p>
                  </div>
                </div>

                {/* CTA */}
                <div className="space-y-3 border-t border-dashed border-[#e3dbcd] pt-6">
                  <Button
                    type="button"
                    size="xl"
                    onClick={startGame}
                    className="min-h-13 w-full rounded-2xl text-[15px]"
                  >
                    {mode === 'online' ? (
                      <>
                        <Globe2 className="size-4.5" /> Tạo phòng &amp; lấy link mời
                        <ArrowRight className="size-4" />
                      </>
                    ) : (
                      <>
                        <Keyboard className="size-4.5" /> Bắt đầu chơi ngay
                        <ArrowRight className="size-4" />
                      </>
                    )}
                  </Button>
                  <p className="text-center text-[11px] font-medium text-muted-foreground">
                    {mode === 'online'
                      ? `Phòng ${selectedMeta.name} · ${describeTurnSeconds(turnSeconds)} · bạn là người chơi 1, gửi link cho đối thủ vào ghế còn lại.`
                      : `Bàn ${selectedMeta.name} · ${describeTurnSeconds(turnSeconds)} · chuyền tay thiết bị khi hết lượt.`}
                  </p>

                  {mode === 'online' && (
                    <form onSubmit={handleJoin} className="mt-4 rounded-2xl border border-[#e6dfd2] bg-white/50 p-3.5">
                      <Label htmlFor="join-code" className="mb-1.5 flex items-center gap-1.5 text-xs text-foreground/80">
                        <Hash className="size-3.5 text-muted-foreground" />
                        Hoặc vào phòng có sẵn
                      </Label>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <Input
                          id="join-code"
                          value={joinInput}
                          onChange={(event) => {
                            setJoinInput(event.target.value);
                            if (joinError) setJoinError(null);
                          }}
                          placeholder="Dán link mời hoặc mã phòng (vd: k7m2pxq4rt8)"
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          aria-invalid={Boolean(joinError)}
                          aria-describedby={joinError ? 'join-code-error' : undefined}
                          className="h-11 flex-1 font-mono text-xs"
                        />
                        <Button type="submit" variant="outline" size="lg" className="h-11 shrink-0 rounded-xl px-4">
                          <Link2 className="size-4" /> Vào phòng
                        </Button>
                      </div>
                      {joinError && (
                        <p id="join-code-error" className="mt-2 text-[11.5px] font-semibold text-destructive">
                          {joinError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Summary sidebar */}
            <aside className="space-y-4 lg:sticky lg:top-6">
              <Card className="border-[#e6dfd2]">
                <CardHeader className="pb-2">
                  <CardTitle className="text-[17px]">Ván đấu của bạn</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-1">
                  <div className="flex items-center gap-3 rounded-2xl border border-[#e7dfd2] bg-white/55 px-3.5 py-3">
                    <GameMark gameId={gameId} small />
                    <div className="min-w-0">
                      <p className="font-display text-lg leading-none font-semibold text-foreground">
                        {selectedMeta.name}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-muted-foreground">{selectedMeta.tagline}</p>
                    </div>
                  </div>
                  <dl className="space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#e8e1d5] pb-2">
                      <dt className="font-medium text-muted-foreground">Chế độ</dt>
                      <dd className="text-right font-bold text-foreground">
                        {mode === 'online' ? 'Online · qua link mời' : 'Chung một máy'}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3 border-b border-dashed border-[#e8e1d5] pb-2">
                      <dt className="font-medium text-muted-foreground">Luật</dt>
                      <dd className="text-right font-bold text-foreground">
                        {gameId === 'caro'
                          ? `${CARO_RULE_META[caroRule].label} · ${caroSize}×${caroSize}`
                          : 'Cờ vua chuẩn quốc tế'}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="font-medium text-muted-foreground">Thời gian</dt>
                      <dd className="text-right font-bold text-foreground">{describeTurnSeconds(turnSeconds)}</dd>
                    </div>
                  </dl>
                  {gameId === 'caro' && (
                    <p className="rounded-xl border border-dashed border-[#e3dbcd] bg-white/45 px-3 py-2.5 text-[11px] leading-relaxed font-medium text-muted-foreground">
                      {CARO_RULE_META[caroRule].description}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card className="border-[#e6dfd2] bg-transparent shadow-none">
                <CardContent className="space-y-3 p-4 text-[11.5px] leading-relaxed font-medium text-muted-foreground">
                  <p className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-white text-primary shadow-[0_1px_0_#e5ded1]">
                      <Link2 className="size-3.5" />
                    </span>
                    <span>
                      <b className="text-foreground">Chia sẻ dễ dàng:</b> khi tạo phòng online, bấm “Copy link
                      mời” rồi gửi qua Zalo / Messenger. Đối thủ mở link là vào ngay ghế P2.
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-white text-accent shadow-[0_1px_0_#e5ded1]">
                      <Users className="size-3.5" />
                    </span>
                    <span>
                      <b className="text-foreground">Có khán giả:</b> người thứ ba mở link sẽ thành khán giả —
                      xem trực tiếp và thả reaction cổ vũ mà không ảnh hưởng ván đấu.
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-white text-primary shadow-[0_1px_0_#e5ded1]">
                      <Sparkles className="size-3.5" />
                    </span>
                    <span>
                      <b className="text-foreground">Đổi bàn giữa chừng:</b> đang đánh Caro vẫn có thể chuyển
                      sang Cờ Vua (hoặc ngược lại) ngay trong ván.
                    </span>
                  </p>
                </CardContent>
              </Card>
            </aside>
          </div>
        </section>

        <footer className="mt-14 flex flex-col items-center gap-1.5 border-t border-dashed border-[#e0d8c9] pt-6 text-center text-[11px] font-medium text-muted-foreground">
          <p>Bàn Cờ — Caro &amp; Cờ Vua trực tuyến cho hai người. Không quảng cáo, không cần tài khoản.</p>
          <p className="text-muted-foreground/75">Đồng bộ Supabase Realtime · Âm thanh Web Audio tổng hợp</p>
        </footer>
      </main>
    </div>
  );
}
