'use client';

import Link from 'next/link';
import { ArrowLeft, Info } from 'lucide-react';

import { CowRaceApp } from '@/components/cow-race-app';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface RoomFallbackProps {
  roomId: string;
}

/**
 * Graceful fallback when Supabase env vars are not configured: the room route
 * still works as the local single-screen game with a clear helper notice.
 */
export function RoomFallback({ roomId }: RoomFallbackProps) {
  const notice = (
    <Card className="mb-5 rounded-3xl border-2 border-[#efcf8a] bg-[#fff7e2] p-4 shadow-sticker-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#ffe3a9] text-[#8a4f0d] shadow-[0_3px_0_#e4bf79]">
          <Info className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-display text-lg leading-tight font-extrabold text-brand-brown">
              Chế độ phòng xem chung chưa được bật
            </p>
            <Badge variant="sun" className="px-2.5 py-1 text-[10.5px] tracking-normal normal-case">
              Phòng #{roomId}
            </Badge>
          </div>
          <p className="text-xs leading-relaxed font-semibold text-brand-brown-soft">
            Phòng <b>#{roomId}</b> đang tạm tắt nên cả nhà chưa vào xem chung được. Trong lúc chờ, bạn vẫn chơi vui ở chế
            độ một màn hình bên dưới nhé!
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className="shrink-0 rounded-xl">
          <Link href="/">
            <ArrowLeft className="size-4" />
            Về trang chủ
          </Link>
        </Button>
      </div>
    </Card>
  );

  return <CowRaceApp topNotice={notice} showRoomCta={false} />;
}
