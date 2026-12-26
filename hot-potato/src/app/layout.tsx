import type { Metadata, Viewport } from 'next';
import { Baloo_2, Be_Vietnam_Pro } from 'next/font/google';

import { SoundProvider } from '@/components/SoundProvider';
import { Toaster } from '@/components/ui/sonner';

import './globals.css';

const bodyFont = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-body',
  display: 'swap',
});

const displayFont = Baloo_2({
  subsets: ['latin', 'vietnamese'],
  weight: ['600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BOM NỔ TRÊN TAY — Hot Potato Party',
  description:
    'Game tiệc bom nổ trên tay cực lầy: truyền bom chạy đua cùng 35 thử thách mini-game, 25 hình phạt hài hước. Chơi chung 1 máy hoặc tạo phòng online cùng hội bạn!',
  keywords: ['bom nổ trên tay', 'hot potato', 'game tiệc', 'party game', 'game vui', 'hội bạn'],
  openGraph: {
    title: 'BOM NỔ TRÊN TAY — Hot Potato Party',
    description:
      '35 thử thách chớp nhoáng, 25 hình phạt lầy lội. Ai ôm bom khi nổ thì… lĩnh phạt!',
    type: 'website',
    locale: 'vi_VN',
  },
};

export const viewport: Viewport = {
  themeColor: '#090c1e',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <SoundProvider>
          {children}
          <Toaster />
        </SoundProvider>
      </body>
    </html>
  );
}
