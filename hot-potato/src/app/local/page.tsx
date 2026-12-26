import type { Metadata } from 'next';

import { LocalGame } from '@/components/LocalGame';

export const metadata: Metadata = {
  title: 'Chơi chung 1 máy — BOM NỔ TRÊN TAY',
  description: 'Pass & Play: chuyền tay chiếc điện thoại, vượt 35 thử thách và đừng ôm bom khi nó nổ!',
};

export default function LocalPage() {
  return <LocalGame />;
}
