import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Dancing_Script, Playfair_Display } from 'next/font/google';
import './globals.css';

const playfair = Playfair_Display({
  subsets: ['latin', 'vietnamese'],
  weight: ['500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const dancingScript = Dancing_Script({
  subsets: ['latin', 'vietnamese'],
  weight: ['600', '700'],
  variable: '--font-cursive',
  display: 'swap',
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Merry Little Secrets',
  description: 'Who will you bring holiday joy to this Christmas?',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#FAF6EF',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${dancingScript.variable} ${beVietnamPro.variable}`}
    >
      <body className="min-h-dvh bg-[#FAF6EF] text-[#2B2420] antialiased selection:bg-[#E8C7C8]/60 selection:text-[#234D3C]">
        {children}
      </body>
    </html>
  );
}
