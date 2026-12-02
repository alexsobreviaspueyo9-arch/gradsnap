'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { normalizeHttpUrl } from '@/lib/url'
import { addReferrals, createDraftProfile, setLeadEstado, setLeadSkip } from '@/app/admin/leads/actions'
import { generateDrafts, logObjection, suppressLead } from '@/app/admin/leads/message-actions'
import { OBJECTION_TEMPLATES } from '@/lib/recruiting/objections'
import { FUNNEL_LABELS, type FunnelStage } from '@/lib/recruiting/funnel'
import { LEAD_ESTADOS, type Lead, type LeadEstado } from '@/types/database'

type Props = {
  leads: Lead[]
  estadoLabels: Record<LeadEstado, string>
  stages: Record<string, FunnelStage>
}

const SELECT =
  'h-9 rounded-lg border border-input bg-card px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'
const INPUT =
  'h-9 min-w-0 flex-1 rounded-lg border border-input bg-card px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50'

// A replied lead names up to 2 people to refer; each becomes a linked lead.
function ReferralForm({ leadId }: { leadId: string }) {
  const [rows, setRows] = useState([
    { nombre: '', contact: '' },
    { nombre: '', contact: '' },
  ])
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  function setRow(i: number, field: 'nombre' | 'contact', value: string) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [field]: value } : r)))
  }

  function submit() {
    setMsg(null)
    const referrals = rows
      .filter((r) => r.nombre.trim())
      .map((r) => {
        const contact = r.contact.trim()
        return {
          nombre: r.nombre.trim(),
          contact_email: contact.includes('@') ? contact : undefined,
          instagram_handle: contact && !contact.includes('@') ? contact : undefined,
        }
      })
    if (referrals.length === 0) {
      setMsg('Add at least one name.')
      return
    }
    startTransition(async () => {
      const result = await addReferrals(leadId, referrals)
      if (result.error) setMsg(result.error)
      else {
        setMsg(`Added ${result.added} referral${result.added === 1 ? '' : 's'}.`)
        setRows([
          { nombre: '', contact: '' },
          { nombre: '', contact: '' },
        ])
      }
    })
  }

  return (
    <div className="mt-3 rounded-2xl bg-muted p-3">
      <p className="text-xs text-muted-foreground">Who would they refer? (name + @handle or email)</p>
      <div className="mt-2 space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <input
              className={INPUT}
              placeholder="Name"
              aria-label={`Referral ${i + 1} name`}
              value={r.nombre}
              onChange={(e) => setRow(i, 'nombre', e.target.value)}
            />
            <input
              className={INPUT}
              placeholder="@handle or email"
              aria-label={`Referral ${i + 1} contact`}
              value={r.contact}
              onChange={(e) => setRow(i, 'contact', e.target.value)}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" className="h-9 px-3" disabled={isPending} onClick={submit}>
          Add referrals
        </Button>
        {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
      </div>
    </div>
  )
}

// Log an objection a contacted lead raised, tagged for the weekly report.
function ObjectionLogger({ leadId }: { leadId: string }) {
  const [tag, setTag] = useState('')
  const [isPending, startTransition] = useTransition()
  const [msg, setMsg] = useState<string | null>(null)

  function save() {
    if (!tag) return
    setMsg(null)
    startTransition(async () => {
      const result = await logObjection(leadId, tag)
      setMsg(result.error ?? 'Logged')
      if (!result.error) setTag('')
    })
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`obj-${leadId}`}>
        Log an objection
      </label>
      <select id={`obj-${leadId}`} className={SELECT} value={tag} onChange={(e) => setTag(e.target.value)}>
        <option value="">Log objection…</option>
        {OBJECTION_TEMPLATES.map((t) => (
          <option key={t.id} value={t.id}>
            {t.label}
          </option>
        ))}
        <option value="other">Other</option>
      </select>
      <Button type="button" variant="outline" size="sm" className="h-9 px-3" disabled={isPending || !tag} onClick={save}>
        Log
      </Button>
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  )
}

function LeadRow({ lead, estadoLabels, stage }: { lead: Lead; estadoLabels: Props['estadoLabels']; stage?: FunnelStage }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [isCopied, setIsCopied] = useState(false)
  const [inviteLink, setInviteLink] = useState<string | null>(null)
  const [isLinkCopied, setIsLinkCopied] = useState(false)
  const website = normalizeHttpUrl(lead.website)

  function changeEstado(estado: LeadEstado) {
    setError(null)
    startTransition(async () => {
      const result = await setLeadEstado(lead.id, estado)
      if (result.error) setError(result.error)
    })
  }

  function createDraft() {
    setError(null)
    startTransition(async () => {
      const result = await createDraftProfile(lead.id)
      if (result.error) setError(result.error)
      else setInviteLink(result.link)
    })
  }

  async function copyInviteLink() {
    if (!inviteLink) return
    try {
      await navigator.clipboard.writeText(inviteLink)
      setIsLinkCopied(true)
      setTimeout(() => setIsLinkCopied(false), 2000)
    } catch {
      setError("Couldn't copy. Select the link by hand.")
    }
  }

  async function copyDraft() {
    if (!lead.borrador_mensaje) return
    try {
      await navigator.clipboard.writeText(lead.borrador_mensaje)
      setIsCopied(true)
      setTimeout(() => setIsCopied(false), 2000)
    } catch {
      setError("Couldn't copy. Select the text by hand.")
    }
  }

  function toggleSkip() {
    setError(null)
    startTransition(async () => {
      const result = await setLeadSkip(lead.id, !lead.skip)
      if (result.error) setError(result.error)
    })
  }

  const canDraft = lead.estado !== 'no_contactar' && Boolean(lead.contact_email || lead.instagram_handle)

  function makeDrafts() {
    setError(null)
    startTransition(async () => {
      const result = await generateDrafts(lead.id)
      setError(result.error ?? 'Drafts added to the approval queue above.')
    })
  }

  function unsubscribe() {
    setError(null)
    startTransition(async () => {
      const result = await suppressLead(lead.id)
      if (result.error) setError(result.error)
    })
  }

  return (
    <tr className={cn('border-t align-top', lead.skip && 'opacity-60')}>
      <td className="px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-bold tabular-nums">{lead.score ?? '—'}</span>
          <Badge variant="secondary">{lead.prioridad ?? 'None'}</Badge>
        </div>
        {lead.score_reason && <p className="mt-1 text-xs text-muted-foreground">{lead.score_reason}</p>}
        {lead.skip && <p className="mt-1 text-xs font-medium text-muted-foreground">Skipped</p>}
      </td>
      <td className="px-4 py-3">
        <p className="font-medium">{lead.nombre}</p>
        <p className="text-xs text-muted-foreground">
          {[lead.zona, lead.fuente].filter(Boolean).join(', ')}
        </p>
        {stage && (
          <Badge variant="secondary" className="mt-1">
            {FUNNEL_LABELS[stage]}
          </Badge>
        )}
        {lead.motivo_encaje && <p className="mt-1 text-xs text-muted-foreground">{lead.motivo_encaje}</p>}
      </td>
      <td className="px-4 py-3 text-sm">
        {lead.instagram_handle && <p>@{lead.instagram_handle.replace(/^@/, '')}</p>}
        {website && (
          <a href={website} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">
            {lead.website}
          </a>
        )}
        {lead.contact_email && <p className="break-all">{lead.contact_email}</p>}
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 px-3"
            disabled={!lead.borrador_mensaje}
            onClick={copyDraft}
          >
            {isCopied ? 'Copied' : 'Copy draft'}
          </Button>
          <label className="sr-only" htmlFor={`estado-${lead.id}`}>
            Status of {lead.nombre}
          </label>
          <select
            id={`estado-${lead.id}`}
            className={SELECT}
            value={lead.estado}
            disabled={isPending}
            onChange={(e) => changeEstado(e.target.value as LeadEstado)}
          >
            {LEAD_ESTADOS.map((e) => (
              <option key={e} value={e}>
                {estadoLabels[e]}
              </option>
            ))}
          </select>
          {canDraft && (
            <Button type="button" size="sm" className="h-9 px-3" disabled={isPending} onClick={makeDrafts}>
              Generate drafts
            </Button>
          )}
          {lead.estado !== 'no_contactar' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 px-3 text-destructive hover:bg-destructive/10"
              disabled={isPending}
              onClick={unsubscribe}
            >
              Unsubscribe
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className="h-9 px-3" disabled={isPending} onClick={toggleSkip}>
            {lead.skip ? 'Unskip' : 'Skip'}
          </Button>
          {lead.estado === 'respondio' && (
            <Button
              type="button"
              size="sm"
              className="h-9 px-3"
              disabled={isPending}
              onClick={createDraft}
            >
              Create draft profile
            </Button>
          )}
        </div>
        {inviteLink && (
          <div className="mt-3 rounded-2xl bg-muted p-3">
            <p className="text-xs text-muted-foreground">
              Claim link for this profile (single use, expires in 14 days). Send it yourself:
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 text-xs break-all">{inviteLink}</code>
              <Button type="button" variant="outline" size="sm" className="h-9 px-3" onClick={copyInviteLink}>
                {isLinkCopied ? 'Copied' : 'Copy link'}
              </Button>
            </div>
          </div>
        )}
        {(lead.estado === 'contactado' || lead.estado === 'respondio') && <ObjectionLogger leadId={lead.id} />}
        {lead.estado === 'respondio' && <ReferralForm leadId={lead.id} />}
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </td>
    </tr>
  )
}

export function LeadsTable({ leads, estadoLabels, stages }: Props) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card">
      <table className="w-full min-w-[720px] text-left">
        <thead className="text-xs text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Score</th>
            <th scope="col" className="px-4 py-3 font-medium">Photographer</th>
            <th scope="col" className="px-4 py-3 font-medium">Contact</th>
            <th scope="col" className="px-4 py-3 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead) => (
            <LeadRow key={lead.id} lead={lead} estadoLabels={estadoLabels} stage={stages[lead.id]} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
