'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { UploadCloud, X, RotateCw, Check } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { createDeliveryUploads, submitDelivery } from '@/app/photographer/sessions/actions'
import { cn } from '@/lib/utils'

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 25 * 1024 * 1024
const MAX_FILES = 150
const CONCURRENCY = 3

type Item = {
  id: string
  file: File
  previewUrl: string
  status: 'queued' | 'uploading' | 'done' | 'error'
  path?: string
}

function extOf(file: File): string {
  if (file.type === 'image/png') return 'png'
  if (file.type === 'image/webp') return 'webp'
  return 'jpg'
}

export function DeliveryUploader({
  bookingId,
  deliveryId,
  existingCount,
}: {
  bookingId: string
  deliveryId: string
  existingCount: number
}) {
  const supabase = createClient()
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const itemsRef = useRef<Item[]>([])
  useEffect(() => {
    itemsRef.current = items
  }, [items])
  useEffect(() => {
    return () => {
      for (const it of itemsRef.current) URL.revokeObjectURL(it.previewUrl)
    }
  }, [])

  function addFiles(list: FileList | File[]) {
    const incoming = Array.from(list)
    setItems((prev) => {
      const room = MAX_FILES - existingCount - prev.length
      if (room <= 0) {
        toast.error(`You can upload up to ${MAX_FILES} photos.`)
        return prev
      }
      const next: Item[] = []
      for (const file of incoming.slice(0, room)) {
        if (!ACCEPT.includes(file.type)) {
          toast.error(`${file.name}: only JPEG, PNG or WebP.`)
          continue
        }
        if (file.size > MAX_BYTES) {
          toast.error(`${file.name} is over 25MB.`)
          continue
        }
        next.push({
          id: crypto.randomUUID(),
          file,
          previewUrl: URL.createObjectURL(file),
          status: 'queued',
        })
      }
      return [...prev, ...next]
    })
  }

  function removeItem(id: string) {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id)
      if (target) URL.revokeObjectURL(target.previewUrl)
      return prev.filter((i) => i.id !== id)
    })
  }

  function patch(id: string, p: Partial<Item>) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...p } : i)))
  }

  async function uploadOne(item: Item, ticket: { path: string; token: string }) {
    patch(item.id, { status: 'uploading' })
    const { error } = await supabase.storage.from('deliveries').uploadToSignedUrl(ticket.path, ticket.token, item.file)
    if (error) {
      patch(item.id, { status: 'error' })
      return
    }
    const { error: insertError } = await supabase.from('delivery_files').insert({
      delivery_id: deliveryId,
      storage_path: ticket.path,
      filename: item.file.name,
      size_bytes: item.file.size,
    })
    patch(item.id, insertError ? { status: 'error' } : { status: 'done', path: ticket.path })
  }

  async function uploadQueued() {
    const queued = itemsRef.current.filter((i) => i.status === 'queued' || i.status === 'error')
    if (queued.length === 0) return
    setBusy(true)
    const res = await createDeliveryUploads(bookingId, queued.map((q) => extOf(q.file)))
    if ('error' in res) {
      setBusy(false)
      toast.error(res.error)
      return
    }
    const uploads = res.uploads
    // 3 at a time.
    let cursor = 0
    async function worker() {
      while (cursor < queued.length) {
        const i = cursor++
        await uploadOne(queued[i], uploads[i])
      }
    }
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queued.length) }, worker))
    setBusy(false)
  }

  async function submit() {
    const confirmed = window.confirm(
      "Your client will have 48 hours to review. You won't be able to edit after submitting.",
    )
    if (!confirmed) return
    setBusy(true)
    const res = await submitDelivery(bookingId)
    setBusy(false)
    if ('error' in res) {
      toast.error(res.error)
      return
    }
    toast.success('Photos submitted')
    router.refresh()
  }

  const doneCount = items.filter((i) => i.status === 'done').length
  const totalCount = existingCount + doneCount
  const hasPending = items.some((i) => i.status === 'queued' || i.status === 'error' || i.status === 'uploading')

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          addFiles(e.dataTransfer.files)
        }}
        className={cn(
          'flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-border bg-card px-4 py-10 text-center transition-colors',
          dragging && 'border-primary bg-secondary/40',
        )}
      >
        <UploadCloud className="size-7 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground">Drag photos here, or</p>
        <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
          Choose photos
        </Button>
        <p className="text-xs text-muted-foreground">JPEG, PNG or WebP · up to 25MB each</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) addFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {items.length > 0 ? (
        <>
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm font-semibold">{totalCount} photos</p>
            {hasPending ? (
              <Button type="button" variant="outline" onClick={uploadQueued} disabled={busy}>
                {busy ? 'Uploading…' : 'Upload'}
              </Button>
            ) : null}
          </div>
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {items.map((it) => (
              <li key={it.id} className="relative aspect-square overflow-hidden rounded-xl border border-border">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.previewUrl} alt="" className="size-full object-cover" />
                <div className="absolute inset-0 flex items-center justify-center bg-foreground/0">
                  {it.status === 'uploading' ? (
                    <span className="rounded bg-foreground/60 px-1.5 py-0.5 text-xs text-background">Uploading…</span>
                  ) : it.status === 'done' ? (
                    <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-success text-background">
                      <Check className="size-3" aria-hidden />
                    </span>
                  ) : it.status === 'error' ? (
                    <button
                      type="button"
                      onClick={() => patch(it.id, { status: 'queued' })}
                      aria-label="Retry"
                      className="flex size-6 items-center justify-center rounded-full bg-destructive text-background"
                    >
                      <RotateCw className="size-3.5" aria-hidden />
                    </button>
                  ) : null}
                </div>
                {it.status !== 'uploading' && it.status !== 'done' ? (
                  <button
                    type="button"
                    onClick={() => removeItem(it.id)}
                    aria-label="Remove"
                    className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-foreground/60 text-background"
                  >
                    <X className="size-3" aria-hidden />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-6 flex justify-end">
        <Button type="button" onClick={submit} disabled={busy || totalCount < 1 || hasPending}>
          Submit photos
        </Button>
      </div>
    </div>
  )
}
