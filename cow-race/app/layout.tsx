import type { Metadata, Viewport } from 'next';
import { Baloo_2, Be_Vietnam_Pro } from 'next/font/google';

import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

import './globals.css';

const bodyFont = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-body',
  display: 'swap',
});

const displayFont = Baloo_2({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Đua Bò ỤM BÒ — Vòng quay đua bò vui nhộn cho hội bạn',
  description:
    'Chọn người chơi, nhập danh sách, cổ vũ chú bò cưng rồi xem ai cán đích đầu tiên! Đua bò 2D vui nhộn, phòng xem chung trực tuyến, chia sẻ đường đua bằng một cú click.',
  keywords: ['đua bò', 'ụm bò', 'vòng quay', 'game vui', 'hội bạn'],
  openGraph: {
    title: 'Đua Bò ỤM BÒ — ỤM BÒ là chạy!',
    description:
      'Nhập danh sách, xem chú bò nào về đích đầu tiên. Chơi vui cùng hội bạn ngay trên điện thoại hay máy tính!',
    type: 'website',
    locale: 'vi_VN',
  },
};

export const viewport: Viewport = {
  themeColor: '#fff8e8',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <TooltipProvider>{children}</TooltipProvider>
        <Toaster />
      </body>
    </html>
  );
}
