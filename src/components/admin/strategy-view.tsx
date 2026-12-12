'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { approveMarketStrategy } from '@/app/admin/marketing/actions'
import type { MarketStrategy } from '@/lib/marketing/strategy'
import type { MarketStatus } from '@/types/database'

// Read-only strategy for one market plus the human Approve gate. Approval status
// comes from the DB (marketing_markets), not the file.
export function StrategyView({
  strategy,
  status,
  waitlistUrl,
}: {
  strategy: MarketStrategy
  status: MarketStatus
  waitlistUrl: string
}) {
  const [isPending, startTransition] = useTransition()
  const [note, setNote] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const approved = status === 'approved'

  function handleApprove() {
    setNote(null)
    startTransition(async () => {
      const res = await approveMarketStrategy(strategy.id)
      setNote(res.ok ? 'Strategy approved.' : (res.error ?? 'Could not approve.'))
    })
  }

  function handleCopyLink() {
    void navigator.clipboard.writeText(waitlistUrl)
    setCopied(true)
  }

  return (
    <section className="space-y-6">
      <article className="space-y-5 rounded-[var(--radius-card)] border border-border bg-card p-6">
        <header className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-bold tracking-[-0.03em]">{strategy.label}</h2>
          <Badge className={approved ? 'bg-accent text-accent-foreground' : 'bg-muted text-foreground'}>
            {approved ? 'approved' : 'draft'}
          </Badge>
        </header>

        <p className="text-sm whitespace-pre-wrap">{strategy.positioning}</p>

        <StrategyList title="Messages" items={strategy.messages} />
        <StrategyList title="Channels" items={strategy.channels} />
        <StrategyList title="Promotions" items={strategy.promotions} />
        <StrategyList title="KPIs" items={strategy.kpis} />

        <div className="border-t border-border pt-4">
          <h3 className="text-sm font-bold tracking-[-0.03em]">Waitlist link</h3>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <a href={waitlistUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline underline-offset-4">
              {waitlistUrl}
            </a>
            <Button type="button" variant="secondary" onClick={handleCopyLink} className="h-11 px-4">
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
        </div>

        <footer className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button type="button" onClick={handleApprove} disabled={isPending || approved} className="h-11 px-5">
            {approved ? 'Approved' : isPending ? 'Approving…' : 'Approve strategy'}
          </Button>
          {note && <p className="text-sm text-muted-foreground">{note}</p>}
        </footer>
      </article>
    </section>
  )
}

function StrategyList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className="text-sm font-bold tracking-[-0.03em]">{title}</h3>
      <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item} className="border-t border-border pt-1 first:border-t-0 first:pt-0">
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}
