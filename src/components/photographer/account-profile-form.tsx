'use client'

import { useRef, useState } from 'react'
import { z } from 'zod'
import { toast } from 'sonner'
import Image from 'next/image'
import { createClient } from '@/lib/supabase/client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { normalizeHttpUrl } from '@/lib/url'
import { socialUrl, INSTAGRAM_BASE, TIKTOK_BASE } from '@/lib/social'

const MAX_AVATAR_BYTES = 5 * 1024 * 1024
const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp']

const schema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().max(60),
  instagram: z.string().trim().max(200),
  tiktok: z.string().trim().max(200),
  website: z.string().trim().max(300),
})

type Props = {
  userId: string
  email: string
  fullName: string
  displayName: string
  avatarUrl: string | null
  instagramUrl: string | null
  tiktokUrl: string | null
  websiteUrl: string | null
  hourlyRateCents: number | null
}

function splitName(full: string, display: string): { first: string; last: string } {
  const name = (full || display).trim()
  if (!name) return { first: '', last: '' }
  const parts = name.split(/\s+/)
  return { first: parts[0], last: parts.slice(1).join(' ') }
}

export function AccountProfileForm(props: Props) {
  const supabase = createClient()
  const fileRef = useRef<HTMLInputElement>(null)

  const initial = splitName(props.fullName, props.displayName)
  const [firstName, setFirstName] = useState(initial.first)
  const [lastName, setLastName] = useState(initial.last)
  const [instagram, setInstagram] = useState(props.instagramUrl ?? '')
  const [tiktok, setTiktok] = useState(props.tiktokUrl ?? '')
  const [website, setWebsite] = useState(props.websiteUrl ?? '')
  const [hourly, setHourly] = useState(props.hourlyRateCents != null ? String(props.hourlyRateCents / 100) : '')
  const hourlyDollars = Number(hourly)
  const hourlyValid = hourly.trim() !== '' && Number.isFinite(hourlyDollars) && hourlyDollars > 0 && hourlyDollars <= 1000
  const [avatarUrl, setAvatarUrl] = useState<string | null>(props.avatarUrl)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)

  const nameInitial = (firstName || props.email).charAt(0).toUpperCase()

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!AVATAR_TYPES.includes(file.type)) {
      toast.error('Please choose a PNG, JPEG or WebP image.')
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('That image is over 5MB.')
      return
    }
    setUploading(true)
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
    const path = `${props.userId}/avatar-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    setUploading(false)
    if (error) {
      toast.error('Could not upload the image. Please try again.')
      return
    }
    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    setAvatarUrl(data.publicUrl)
  }

  function resetForm() {
    setFirstName(initial.first)
    setLastName(initial.last)
    setInstagram(props.instagramUrl ?? '')
    setTiktok(props.tiktokUrl ?? '')
    setWebsite(props.websiteUrl ?? '')
    setHourly(props.hourlyRateCents != null ? String(props.hourlyRateCents / 100) : '')
    setAvatarUrl(props.avatarUrl)
  }

  async function handleSave() {
    const parsed = schema.safeParse({ firstName, lastName, instagram, tiktok, website })
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Please check the form.')
      return
    }
    if (hourly.trim() !== '' && !hourlyValid) {
      toast.error('Enter an hourly price between $1 and $1000.')
      return
    }
    const displayName = `${parsed.data.firstName} ${parsed.data.lastName}`.trim()
    setSaving(true)
    const { error: ppError } = await supabase
      .from('photographer_profiles')
      .update({
        display_name: displayName,
        avatar_url: avatarUrl,
        instagram_url: socialUrl(INSTAGRAM_BASE, parsed.data.instagram),
        tiktok_url: socialUrl(TIKTOK_BASE, parsed.data.tiktok),
        website_url: normalizeHttpUrl(parsed.data.website),
        hourly_rate_cents: hourly.trim() === '' ? null : Math.round(hourlyDollars * 100),
      })
      .eq('user_id', props.userId)
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ full_name: displayName })
      .eq('id', props.userId)
    setSaving(false)
    if (ppError || profileError) {
      toast.error('Could not save your profile. Please try again.')
      return
    }
    toast.success('Profile saved')
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-[-0.03em]">Profile</h1>

      {/* Avatar */}
      <div className="mt-6 border-t border-border pt-6">
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <Image
              src={avatarUrl}
              alt=""
              width={64}
              height={64}
              className="size-16 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="flex size-16 shrink-0 items-center justify-center rounded-full bg-secondary text-2xl font-bold text-foreground"
            >
              {nameInitial}
            </span>
          )}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Uploading…' : 'Upload image'}
              </Button>
              {avatarUrl ? (
                <Button type="button" variant="ghost" onClick={() => setAvatarUrl(null)}>
                  Remove
                </Button>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">PNG, JPEG or WebP under 5MB</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={handleAvatarChange}
          />
        </div>
      </div>

      {/* Name */}
      <div className="grid gap-4 border-t border-border py-6 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="first-name">First name</Label>
          <Input id="first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="last-name">Last name</Label>
          <Input id="last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
        </div>
      </div>

      {/* Links */}
      <div className="flex flex-col gap-4 border-t border-border py-6">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="instagram">Instagram</Label>
          <Input
            id="instagram"
            placeholder="@handle or link"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tiktok">TikTok</Label>
          <Input
            id="tiktok"
            placeholder="@handle or link"
            value={tiktok}
            onChange={(e) => setTiktok(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="website">Website</Label>
          <Input
            id="website"
            placeholder="https://…"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>
      </div>

      {/* Pricing */}
      <div className="flex flex-col gap-1.5 border-t border-border py-6">
        <Label htmlFor="hourly-rate">Price per hour (USD)</Label>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">$</span>
          <Input
            id="hourly-rate"
            type="number"
            min="1"
            max="1000"
            step="1"
            inputMode="decimal"
            placeholder="150"
            value={hourly}
            onChange={(e) => setHourly(e.target.value)}
            className="max-w-[12rem]"
          />
          <span className="text-muted-foreground">/ hour</span>
        </div>
        <p className="text-sm text-muted-foreground">
          Clients pay this per hour of session time. GradSnap adds a service fee on top for clients.
        </p>
        {hourlyValid ? (
          <p className="text-sm text-muted-foreground">
            Example: 1 hour = ${hourlyDollars}, 2 hours = ${hourlyDollars * 2}
          </p>
        ) : null}
      </div>

      {/* Email (read-only) */}
      <div className="flex flex-col gap-1.5 border-t border-border py-6">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" value={props.email} readOnly disabled />
        <p className="text-sm text-muted-foreground">Used to log in to your account</p>
      </div>

      {/* Sticky footer */}
      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-2 border-t border-border bg-background px-4 py-3 sm:-mx-6 sm:px-6">
        <Button type="button" variant="outline" onClick={resetForm} disabled={saving}>
          Cancel
        </Button>
        <Button type="button" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  )
}
