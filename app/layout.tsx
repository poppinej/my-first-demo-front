import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import './globals.css'
import { Geist } from 'next/font/google'
import { cn } from '@/lib/utils'

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' })

export const metadata: Metadata = {
  title: 'Learn App 脚手架',
  description: '演示 Next.js 骨架与后端健康检查',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className={cn('font-sans', geist.variable)}>
      <body className="min-h-screen bg-gray-50 text-gray-900">{children}</body>
    </html>
  )
}
