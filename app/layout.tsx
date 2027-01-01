import React from "react"
import type { Metadata } from 'next'
import Script from 'next/script'
import { Sora, Fira_Code } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { GoogleAnalytics } from '@next/third-parties/google'
import './globals.css'

const sora = Sora({
  subsets: ["latin"],
  variable: '--font-sora',
  display: 'swap',
});

const firaCode = Fira_Code({
  subsets: ["latin"],
  variable: '--font-fira-code',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL("https://alexandrebelo.com.br"),
  title: {
    default: "Alexandre Belo | Design Engineer",
    template: "%s | Alexandre Belo",
  },
  description: "Design Engineer. Produtos digitais completos do design ao deploy. Portfolio real em fintech, health, gov, DeFi e monitoramento.",
  keywords: ["design engineer", "IA", "automacao", "vibe coding", "full-stack", "react", "next.js", "produto digital", "Alexandre Belo"],
  authors: [{ name: "Alexandre Belo" }],
  creator: "Alexandre Belo",
  publisher: "Alexandre Belo",
  alternates: {
    canonical: "https://alexandrebelo.com.br",
  },
  icons: {
    icon: [
      { url: "/favicon.ico?ab=2", sizes: "16x16 24x24 32x32 48x48 64x64" },
      { url: "/favicon-96x96.png?ab=2", sizes: "96x96", type: "image/png" },
      { url: "/favicon.svg?ab=2", sizes: "any", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png?ab=2",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "Alexandre Belo | Design Engineer",
    description: "Produtos digitais completos. Do design ao deploy. Com IA aplicada na pratica.",
    url: "https://alexandrebelo.com.br",
    siteName: "Alexandre Belo",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Alexandre Belo | Design Engineer",
    description: "Produtos digitais completos. Do design ao deploy. Com IA aplicada na pratica.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR">
      <body className={`${sora.variable} ${firaCode.variable} font-sans antialiased`}>
        {children}
        <Analytics />
        <Script
          src="https://static.cloudflareinsights.com/beacon.min.js"
          strategy="afterInteractive"
          data-cf-beacon='{"token": "02bfafe2b44c43bbb27488c8f4c9b7b4"}'
        />
      </body>
      <GoogleAnalytics gaId="G-ZWZT47NXRP" />
    </html>
  )
}
