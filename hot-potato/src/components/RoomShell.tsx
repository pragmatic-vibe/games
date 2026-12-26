'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

import { OnlineRoom } from '@/components/OnlineRoom';
import { normalizeRoomId } from '@/lib/room-id';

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
      <main className="bg-party-grid grid min-h-screen place-items-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-card/90 px-6 py-8 text-center shadow-plum">
          <p className="animate-float text-4xl" aria-hidden="true">
            💣
          </p>
          <p className="font-display mt-2 text-xl font-extrabold text-foreground">Đang mở phòng...</p>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">Chuẩn bị sân khấu và quả bom nóng hổi!</p>
        </div>
      </main>
    );
  }

  if (!roomId) {
    return (
      <main className="bg-party-grid grid min-h-screen place-items-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-card/90 px-6 py-8 text-center shadow-plum">
          <p className="text-4xl" aria-hidden="true">
            💣
          </p>
          <h1 className="font-display mt-2 text-2xl font-extrabold text-foreground">Mã phòng không hợp lệ</h1>
          <p className="mt-1.5 text-sm font-semibold text-muted-foreground">
            Đường link phòng chưa đúng — hãy quay về trang chủ và bấm “Tạo phòng Online” nhé!
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#ffb15c]/50 bg-gradient-to-b from-[#ff9a3d] to-[#ff5722] px-5 text-sm font-extrabold text-[#250d02] shadow-ember transition hover:brightness-110"
          >
            <ArrowLeft className="size-4" /> Về trang chủ
          </Link>
        </div>
      </main>
    );
  }

  return <OnlineRoom roomId={roomId} />;
}
