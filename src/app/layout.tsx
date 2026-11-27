import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mitchel Tu — Software Engineering & Applied AI',
  description: 'Mitchel Tu’s portfolio: software engineering, applied AI, autonomous systems, and public projects. UC Irvine, B.S. Software Engineering, expected June 2028.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="antialiased"
    >
      <body>{children}</body>
    </html>
  );
}
