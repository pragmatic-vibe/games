'use client';

import { useState } from 'react';
import { Loader2, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { generateRoomId } from '@/lib/room-id';
import { sfx } from '@/lib/sound';
import { markHostRoom } from '@/lib/storage';

export function CreateRoomButton() {
  const [busy, setBusy] = useState(false);

  const handleCreate = () => {
    if (busy) return;
    setBusy(true);
    sfx.unlock();
    sfx.click();
    const roomId = generateRoomId();
    markHostRoom(roomId);
    // Full navigation so static hosts (Cloudflare Pages `/room/*` rewrite) and
    // dev rewrites both land on /room/<id> with the room id in the URL.
    window.location.assign(`/room/${roomId}`);
  };

  return (
    <Button
      type="button"
      variant="accent"
      size="xl"
      onClick={handleCreate}
      disabled={busy}
      className="min-h-14 w-full text-base sm:w-auto"
    >
      {busy ? <Loader2 className="size-5 animate-spin" /> : <Users className="size-5" />}
      {busy ? 'Đang mở phòng...' : 'Tạo phòng Online'}
    </Button>
  );
}
