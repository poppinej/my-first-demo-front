import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'
import { Geist } from 'next/font/google'
import { siteMetadata } from '@/lib/site-metadata'
import { cn } from '@/lib/utils'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = siteMetadata

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className={cn('font-sans', geist.variable)}>
      <body className="min-h-screen bg-gray-50 text-gray-900">{children}</body>
    </html>
  )
}
