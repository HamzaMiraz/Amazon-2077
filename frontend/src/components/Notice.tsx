import type { ReactNode } from 'react'

const tones = {
  good: 'bg-[#e0f4ea] text-[#0a5233]',
  warn: 'bg-[#fff3cc] text-ink',
  bad: 'bg-[#fdeaec] text-[#8a1220]',
}

export function Notice({ tone, title, children }: { tone: keyof typeof tones; title: string; children?: ReactNode }) {
  return (
    <div role={tone === 'good' ? 'status' : 'alert'} className={`rounded-card px-5 py-4 ${tones[tone]}`}>
      <p className="font-bold">{title}</p>
      {children && <div className="mt-1 leading-snug">{children}</div>}
    </div>
  )
}
