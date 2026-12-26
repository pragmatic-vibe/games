import { Suspense } from 'react';
import type { Metadata } from 'next';

import { RoomArena, RoomPageFallback } from '@/components/RoomArena';

export const metadata: Metadata = {
  title: 'Phòng chơi — Bàn Cờ',
  description: 'Phòng Caro & Cờ Vua trực tuyến cho hai người: đồng bộ nước đi tức thì, có đồng hồ và khán giả xem cùng.',
};

export default function RoomPage() {
  return (
    <Suspense fallback={<RoomPageFallback />}>
      <RoomArena />
    </Suspense>
  );
}
