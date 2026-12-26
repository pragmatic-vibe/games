'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { RoomExperience } from '@/components/room-experience';
import { RoomFallback } from '@/components/room-fallback';
import { Card, CardContent } from '@/components/ui/card';
import { normalizeRoomId } from '@/lib/room-utils';
import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * Static-friendly room shell: the exported /room/ page is served for any
 * /room/<id> URL (Cloudflare Pages `_redirects` rewrite or Next rewrite in dev)
 * and reads the room id from the browser address bar on mount.
 */
export function RoomShell() {
  const [roomId, setRoomId] = useState<string | null>(null);

  useEffect(() => {
    const segments = window.location.pathname.split('/').filter(Boolean);
    let raw = '';
    if (segments[0] === 'room' && segments[1]) {
      try {
        raw = decodeURIComponent(segments[1]);
      } catch {
        raw = '';
      }
    } else {
      raw = new URLSearchParams(window.location.search).get('id') ?? '';
    }
    setRoomId(normalizeRoomId(raw));
  }, []);

  if (roomId === null) {
    return (
      <div className="pasture-dots grid min-h-screen place-items-center px-4 py-10">
        <Card className="w-full max-w-md rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] text-center shadow-sticker">
          <CardContent className="flex flex-col items-center gap-3 px-6 py-8">
            <span className="inline-block size-9 animate-spin rounded-full border-4 border-[#f0e0c2] border-t-primary" />
            <p className="font-display text-xl font-extrabold text-brand-brown">Đang vào phòng xem chung...</p>
            <p className="text-xs font-semibold text-muted-foreground">Kết nối tới phòng và đồng bộ danh sách bò nào!</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!roomId) {
    return (
      <main className="pasture-dots grid min-h-screen place-items-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border-2 border-[#f0dcb6] bg-[#fffdf8] px-6 py-8 text-center shadow-sticker">
          <p className="text-4xl">🐄</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-brown">Mã phòng không hợp lệ</h1>
          <p className="mt-1.5 text-sm font-semibold text-muted-foreground">
            Đường link phòng xem chung chưa đúng — hãy quay về trang chủ và bấm “Tạo phòng đua mới” nhé!
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-xl border-2 border-[#e3c691] bg-white px-4 text-sm font-extrabold text-brand-brown shadow-[0_3px_0_0_#ecd9b8] hover:-translate-y-0.5"
          >
            <ArrowLeft className="size-4" />
            Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  if (!isSupabaseConfigured()) {
    return <RoomFallback roomId={roomId} />;
  }

  return <RoomExperience roomId={roomId} />;
}
