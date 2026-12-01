// TEMPORARY design-review route with mock data. Git-excluded via .git/info/exclude; never ships.
import { notFound } from 'next/navigation'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PageHeader } from '@/components/dashboard/page-header'
import { ClientOverview } from '@/components/dashboard/client-overview'
import { PhotographerOverview } from '@/components/dashboard/photographer-overview'
import { CalendarSearch, type SlotWithPhotographer } from '@/components/client/CalendarSearch'
import { PhotographerDetailView } from '@/components/client/photographer-detail-view'
import { BookingConfirmation } from '@/components/client/booking-confirmation'
import { ProfileForm } from '@/components/photographer/ProfileForm'
import { PortfolioManager } from '@/components/photographer/PortfolioManager'
import { AvailabilityManager } from '@/components/photographer/AvailabilityManager'
import { BookingsManager, type BookingWithDetails } from '@/components/photographer/BookingsManager'
import { MessagesView } from '@/components/chat/messages-view'
import type { Conversation } from '@/lib/chat'
import SelectRolePage from '@/app/onboarding/select-role/page'
import ContractPage from '@/app/onboarding/photographer/contract/page'
import type { AvailabilitySlot, PhotographerProfile, PortfolioPhoto } from '@/types/database'

const IMG = (id: string) => `https://images.unsplash.com/photo-${id}?q=80&w=1200&auto=format&fit=crop`
const PHOTO_IDS = ['1570897234456-a6d0a709574f', '1619279302118-43033660826a', '1639765766830-d829d2fe4219']
const day = (offset: number) => {
  const d = new Date(); d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const photographer = {
  id: 'p1', user_id: 'u1', display_name: 'Maya Chen', bio: 'Candid, warm portraits on campus. Ten years shooting graduations at UVA, VCU and JMU.',
  city: 'Charlottesville, VA', base_price: 180, price_max: 320, session_duration_minutes: 60, specialty: 'Candid', specialty_other: null,
  instagram_url: 'https://instagram.com/mayachen', social_links: [{ label: 'Website', url: 'https://example.com' }],
  weekly_availability: { sat: { start: '09:00', end: '17:00' }, sun: { start: '10:00', end: '16:00' } },
  payment_link: 'https://buy.stripe.com/test', payment_terms: '$50 deposit to confirm, rest on session day', payment_method: 'stripe', requires_deposit: true,
  has_signed_contract: true, contract_signed_at: null, created_at: '',
} as unknown as PhotographerProfile
const slot = (id: string, offset: number, start: string, end: string, booked = false) =>
  ({ id, photographer_id: 'p1', date: day(offset), start_time: start, end_time: end, is_booked: booked }) as AvailabilitySlot
const slots = [slot('s1', 2, '10:00:00', '11:00:00'), slot('s2', 2, '13:00:00', '14:00:00'), slot('s3', 5, '09:30:00', '10:30:00'), slot('s4', 9, '15:00:00', '16:00:00', true), slot('s5', 12, '11:00:00', '12:00:00')]
const photos = Array.from({ length: 6 }, (_, i) => ({ id: `ph${i}`, photographer_id: 'p1', image_url: IMG(PHOTO_IDS[i % 3]), caption: i === 0 ? 'Lawn, golden hour' : null, sort_order: i })) as PortfolioPhoto[]
const other = { ...photographer, id: 'p2', display_name: 'Jordan Reyes', city: 'Richmond, VA', base_price: 140, price_max: null, specialty: 'Classic' }
const searchSlots = [
  ...slots.filter((s) => !s.is_booked).map((s) => ({ ...s, photographer })),
  { ...slot('s9', 2, '16:00:00', '17:00:00'), photographer_id: 'p2', photographer: other },
] as unknown as SlotWithPhotographer[]
const bookings = [
  { id: 'b1', slot_id: 's4', client_id: 'c1', status: 'pending', payment_status: 'pending', created_at: '', deposit_amount: null, slot: slots[3], clientName: 'Ava Thompson' },
  { id: 'b2', slot_id: 's1', client_id: 'c2', status: 'confirmed', payment_status: 'paid', created_at: '', deposit_amount: null, slot: slots[0], clientName: 'Noah Williams' },
  { id: 'b3', slot_id: 's3', client_id: 'c3', status: 'completed', payment_status: 'paid', created_at: '', deposit_amount: null, slot: slots[2], clientName: 'Liam Carter' },
] as unknown as BookingWithDetails[]

const conversations = [
  { id: "b2", status: "confirmed", created_at: "2026-10-10T10:00:00Z", date: day(2), start_time: "10:00:00", counterpartName: "Maya Chen", canWrite: true, lastMessage: { body: "Perfect, see you by the fountain at 10!", created_at: "2026-10-15T18:20:00Z", sender_id: "u1" } },
  { id: "b3", status: "cancelled", created_at: "2026-10-01T10:00:00Z", date: day(9), start_time: "15:00:00", counterpartName: "Jordan Reyes", canWrite: false, lastMessage: { body: "Sorry, I have to cancel this one.", created_at: "2026-10-12T09:00:00Z", sender_id: "u2" } },
] as Conversation[]
const thread = [
  { id: "m1", booking_id: "b2", sender_id: "c2", body: "Hi Maya! Can we shoot near the Rotunda? I would love a few with my family too.", created_at: "2026-10-15T17:58:00Z" },
  { id: "m2", booking_id: "b2", sender_id: "u1", body: "Absolutely. Family shots are included. Bring your cap and gown, and maybe a second outfit.", created_at: "2026-10-15T18:05:00Z" },
  { id: "m3", booking_id: "b2", sender_id: "c2", body: "Great, thanks!", created_at: "2026-10-15T18:12:00Z" },
  { id: "m4", booking_id: "b2", sender_id: "u1", body: "Perfect, see you by the fountain at 10!", created_at: "2026-10-15T18:20:00Z" },
]

export default async function PreviewDesign({ params }: { params: Promise<{ screen: string }> }) {
  const { screen } = await params
  const client = (node: React.ReactNode) => <DashboardShell role="client">{node}</DashboardShell>
  const pro = (node: React.ReactNode) => <DashboardShell role="photographer">{node}</DashboardShell>
  switch (screen) {
    case 'client': return client(<ClientOverview displayName="Ava" email="ava@example.com" fullName="Ava Thompson" upcomingCount={1} pastCount={2} />)
    case 'search': return client(<><PageHeader title="Find a photographer" description="Pick a date to see which photographers are available." /><CalendarSearch initialSlots={searchSlots} paymentsEnabled={false} /></>)
    case 'profile-view': return client(<PhotographerDetailView photographer={photographer} photos={photos} slots={slots.filter((s) => !s.is_booked)} justBooked={false} paymentsEnabled={false} />)
    case 'confirmation': return client(<div className="mx-auto max-w-xl"><BookingConfirmation onBookAnother={undefined as never} booking={{ photographerName: 'Maya Chen', date: day(2), startTime: '10:00:00', endTime: '11:00:00', priceLabel: '$180 - $320', payment: { method: 'stripe', requiresDeposit: true }, paymentTerms: '$50 deposit to confirm, rest on session day', paymentLink: 'https://buy.stripe.com/test' }} /></div>)
    case 'photographer': return pro(<PhotographerOverview displayName="Maya" email="maya@example.com" profileName="Maya Chen" city="Charlottesville, VA" basePrice={180} hasSignedContract photoCount={6} availableSlotCount={4} totalBookingCount={3} />)
    case 'profile': return pro(<><PageHeader title="Your profile" description="This is what clients see before they book." /><ProfileForm profile={photographer} /></>)
    case 'portfolio': return pro(<><PageHeader title="Your portfolio" description="Show your best graduation work." /><PortfolioManager photographerId="p1" initialPhotos={photos} /></>)
    case 'availability': return pro(<><PageHeader title="Your availability" description="Add open time slots for clients to book." /><AvailabilityManager photographerId="p1" initialSlots={slots} /></>)
    case 'bookings': return pro(<><PageHeader title="Bookings" description="Confirm, complete and track payment." /><BookingsManager initialBookings={bookings} /></>)
    case 'messages': return client(<><PageHeader title="Messages" description="Talk to your photographer about your session." /><MessagesView basePath="/preview-design/messages" currentUserId="c2" conversations={conversations} selected={conversations[0]} initialMessages={thread} emptyText="" /></>)
    case 'messages-list': return client(<><PageHeader title="Messages" description="Talk to your photographer about your session." /><MessagesView basePath="/preview-design/messages" currentUserId="c2" conversations={conversations} selected={null} initialMessages={[]} emptyText="" /></>)
    case 'messages-empty': return client(<><PageHeader title="Messages" description="Talk to your photographer about your session." /><MessagesView basePath="/preview-design/messages" currentUserId="c2" conversations={[]} selected={null} initialMessages={[]} emptyText="No chats yet. A chat with your photographer opens here as soon as they confirm your booking." /></>)
    case 'select-role': return <SelectRolePage />
    case 'contract': return <ContractPage />
    default: notFound()
  }
}
