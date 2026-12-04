import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['400', '500', '700', '800'],
});

export const metadata: Metadata = {
  title: 'Syahrul Official · Portfolio',
  description: 'Portofolio Syahrul Mubarak — Full Stack Developer & Gamer dari Sulawesi Tenggara. Dilengkapi AI Chat Assistant.',
  keywords: ['Syahrul', 'Portfolio', 'Full Stack Developer', 'Sulawesi Tenggara'],
  openGraph: {
    title: 'Syahrul Official · Portfolio',
    description: 'Full Stack Developer & Gamer dari Sulawesi Tenggara',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
