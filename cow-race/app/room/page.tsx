import type { Metadata } from 'next';

import { RoomShell } from '@/components/room-shell';

export const metadata: Metadata = {
  title: 'Phòng xem chung — Đua Bò ỤM BÒ',
  description:
    'Cùng cả phòng xem chung một cuộc đua bò: chủ phòng bấm bắt đầu, mọi người cùng đếm ngược và cổ vũ cho chú bò cưng về đích.',
};

export default function RoomPage() {
  return <RoomShell />;
}
