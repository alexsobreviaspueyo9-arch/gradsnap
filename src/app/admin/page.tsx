import { redirect } from 'next/navigation'
import { requireAdmin } from '@/lib/admin'

export default async function AdminHomePage() {
  await requireAdmin()
  redirect('/admin/sessions')
}
