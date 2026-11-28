import { DashboardHeader } from '@/components/dashboard-header'
import { SiteFooterCompact } from '@/components/brand/site-footer-compact'

// Pass `role` for a dashboard, or a custom `header` (the admin area).
export function DashboardShell({
  children,
  ...props
}: (
  | { role: 'photographer' | 'client'; header?: never }
  | { header: React.ReactNode; role?: never }
) & {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      {props.role ? <DashboardHeader role={props.role} /> : props.header}
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
      <SiteFooterCompact />
    </div>
  )
}
