import type { Metadata } from 'next';

import { RoomShell } from '@/components/RoomShell';

export const metadata: Metadata = {
  title: 'Phòng online — BOM NỔ TRÊN TAY',
  description: 'Vào phòng online cùng hội bạn: truyền bom, vượt thử thách và đừng là người ôm bom lúc BÙM!',
};

export default function RoomPage() {
  return <RoomShell />;
}
