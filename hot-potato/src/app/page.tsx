import Link from 'next/link';
import { Flame, Gamepad2, Link2, Sparkles, Swords, Timer, Users } from 'lucide-react';

import { AppHeader } from '@/components/AppHeader';
import { BombSprite } from '@/components/BombSprite';
import { CreateRoomButton } from '@/components/HomeActions';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const STEPS = [
  {
    emoji: '💣',
    title: 'Nhận bom',
    text: 'Bom được truyền quanh vòng tròn. Ai đang giữ bom phải vượt thử thách siêu tốc để chuyền đi!',
  },
  {
    emoji: '⚡',
    title: 'Vượt thử thách',
    text: '35 mini-game hỗn loạn: đập bom, bẫy màu, đọc ngược, đập côn trùng, cân trứng… mỗi ván một kiểu!',
  },
  {
    emoji: '💥',
    title: 'BÙM! Lĩnh phạt',
    text: 'Ngòi nổ bí mật cháy dần. Ai ôm bom lúc nổ mất 1 trái tim và nhận thẻ hình phạt cười xỉu!',
  },
  {
    emoji: '🏆',
    title: 'Trụ đến cuối',
    text: 'Còn 3 trái tim, mất dần theo từng vụ nổ. Ai trụ lại cuối cùng là nhà vô địch!',
  },
];

export default function HomePage() {
  return (
    <div className="bg-party-grid relative min-h-screen overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-20 size-80 rounded-full bg-[#ff5722]/25 blur-3xl" />
        <div className="absolute top-32 -right-24 size-96 rounded-full bg-[#f472b6]/15 blur-3xl" />
        <div className="absolute bottom-0 left-1/3 size-96 rounded-full bg-[#38bdf8]/12 blur-3xl" />
      </div>

      <main className="relative mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        <AppHeader />

        {/* Hero */}
        <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
          <div className="text-center lg:text-left">
            <Badge variant="ember" className="mb-4 gap-1.5 px-3 py-1.5 text-[11px] tracking-normal normal-case">
              <Flame className="size-3.5" /> Game tiệc bom nổ cho hội bạn
            </Badge>
            <h1 className="font-arcade text-[2.9rem] leading-[0.95] font-extrabold text-[#fff6e6] sm:text-6xl lg:text-7xl">
              <span className="block text-glow-ember">BOM NỔ</span>
              <span className="block text-glow-gold text-[#ffd23f]">TRÊN TAY</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed font-bold text-muted-foreground sm:text-lg lg:mx-0">
              Ngòi nổ bí mật đang cháy. Vượt thử thách thật nhanh để chuyền quả bom nóng hổi cho người kế tiếp — kẻo
              <span className="text-[#ffb347]"> BÙM!</span> là lĩnh hình phạt lầy lội cả phòng cười nghiêng ngả.
            </p>

            <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row lg:justify-start">
              <Link
                href="/local"
                className={cn(
                  buttonVariants({ variant: 'default', size: 'xl' }),
                  'min-h-14 w-full text-base sm:w-auto',
                )}
              >
                <Gamepad2 className="size-5" />
                Chơi ngay (1 máy)
              </Link>
              <CreateRoomButton />
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              <Badge variant="outline" className="gap-1.5 px-3 py-1.5 tracking-normal normal-case">
                <Sparkles className="size-3.5 text-[#ffd23f]" /> 35 thử thách
              </Badge>
              <Badge variant="outline" className="gap-1.5 px-3 py-1.5 tracking-normal normal-case">
                <Swords className="size-3.5 text-[#ff8a1f]" /> 25 hình phạt
              </Badge>
              <Badge variant="outline" className="gap-1.5 px-3 py-1.5 tracking-normal normal-case">
                <Users className="size-3.5 text-[#f472b6]" /> 2–12 người chơi
              </Badge>
              <Badge variant="outline" className="gap-1.5 px-3 py-1.5 tracking-normal normal-case">
                <Timer className="size-3.5 text-[#38bdf8]" /> Ngòi nổ bí mật
              </Badge>
            </div>
          </div>

          {/* Bomb showcase */}
          <div className="relative mx-auto flex w-full max-w-md items-center justify-center py-4 lg:py-0">
            <div className="relative grid aspect-square w-full max-w-[360px] place-items-center sm:max-w-[420px]">
              <div className="absolute inset-6 rounded-full bg-[#ff5722]/20 blur-3xl" />
              <div className="absolute inset-0 rounded-full border-2 border-dashed border-white/10 animate-spin-slow" />
              <div className="absolute inset-8 rounded-full border border-white/10" />
              <span className="absolute top-4 left-6 text-3xl animate-float" aria-hidden="true">
                🔥
              </span>
              <span className="absolute right-4 bottom-16 text-3xl animate-float-slow" aria-hidden="true">
                😱
              </span>
              <span className="absolute top-20 right-2 text-2xl animate-wiggle" aria-hidden="true">
                💥
              </span>
              <span className="absolute bottom-4 left-12 text-2xl animate-float" aria-hidden="true">
                🥳
              </span>
              <span className="absolute top-1/2 left-0 text-xl animate-wiggle" aria-hidden="true">
                ✨
              </span>
              <BombSprite intensity={0.62} className="relative z-10 w-[74%]" />
              <div className="absolute bottom-2 rounded-full border border-[#ff9a3d]/40 bg-[#141a3c]/90 px-4 py-1.5 text-xs font-extrabold text-[#ffb347] shadow-ember">
                ⏱️ Ngòi nổ: bí mật!
              </div>
            </div>
          </div>
        </section>

        {/* How to play */}
        <section className="mt-14 sm:mt-20">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold tracking-[0.22em] text-[#ff9a3d] uppercase">Luật chơi</p>
              <h2 className="font-display mt-1 text-2xl font-extrabold text-foreground sm:text-3xl">
                Chơi thế nào cho khỏi nổ? 💣
              </h2>
            </div>
            <Link
              href="/local"
              className="hidden items-center gap-1.5 text-sm font-extrabold text-[#ffb347] hover:text-[#ffd23f] sm:inline-flex"
            >
              <Link2 className="size-4" /> Thử ngay 1 máy
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <Card key={step.title} className="glow-card border-white/10 transition hover:-translate-y-1 hover:border-[#ff9a3d]/40">
                <CardContent className="p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-2xl border border-white/10 bg-[#0d1230] text-2xl shadow-plum">
                      {step.emoji}
                    </span>
                    <span className="font-arcade text-3xl font-extrabold text-white/10">0{index + 1}</span>
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-foreground">{step.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed font-semibold text-muted-foreground">{step.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Modes */}
        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <Card className="border-[#ff9a3d]/25 bg-gradient-to-br from-[#2a1a2e] to-[#141a3c]">
            <CardContent className="flex items-start gap-4 p-5 sm:p-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#ffd23f]/30 bg-[#ffd23f]/10 text-[#ffd23f]">
                <Gamepad2 className="size-6" />
              </span>
              <div>
                <h3 className="font-display text-xl font-extrabold text-foreground">Chơi chung 1 máy</h3>
                <p className="mt-1 text-sm leading-relaxed font-semibold text-muted-foreground">
                  Chuyền tay nhau chiếc điện thoại / tablet. Không cần mạng, không cần tài khoản — bấm là chơi ngay!
                </p>
                <Link
                  href="/local"
                  className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#ffd23f] hover:underline"
                >
                  Vào phòng chơi chung →
                </Link>
              </div>
            </CardContent>
          </Card>
          <Card className="border-[#f472b6]/25 bg-gradient-to-br from-[#221a3f] to-[#141a3c]">
            <CardContent className="flex items-start gap-4 p-5 sm:p-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#f472b6]/30 bg-[#f472b6]/10 text-[#f472b6]">
                <Users className="size-6" />
              </span>
              <div>
                <h3 className="font-display text-xl font-extrabold text-foreground">Tạo phòng Online</h3>
                <p className="mt-1 text-sm leading-relaxed font-semibold text-muted-foreground">
                  Mỗi người một máy, vào phòng bằng link mời + nickname + avatar. Chủ phòng bấm bắt đầu, cả phòng cùng
                  xem bom chạy vòng quanh!
                </p>
                <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-extrabold text-[#ffb347]">
                  Bấm “Tạo phòng Online” ở trên để lấy link mời ↑
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <footer className="mt-12 text-center text-xs font-semibold text-muted-foreground">
          Chơi vui là chính — bom giả, tiếng nổ ảo, nhưng tiếng cười là thật 💥 · BOM NỔ TRÊN TAY
        </footer>
      </main>
    </div>
  );
}
