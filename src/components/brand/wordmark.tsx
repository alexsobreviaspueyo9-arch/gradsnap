import Link from 'next/link'
import { cn } from '@/lib/utils'

// Editorial wordmark: lowercase "gradsnap", bold, no icon mark.
export function Wordmark({
  href = '/',
  className,
}: {
  href?: string
  className?: string
}) {
  return (
    <Link
      href={href}
      aria-label="GradSnap home"
      className={cn(
        'inline-flex min-h-11 items-center text-xl font-bold lowercase tracking-[-0.03em]',
        className
      )}
    >
      gradsnap
    </Link>
  )
}
