// Emphasized headline word. Orange only on dark bands; maroon-700 on light
// (design rule: never orange text on light).
export function Em({ children, onDark = false }: { children: React.ReactNode; onDark?: boolean }) {
  return (
    <em
      className={`uppercase italic ${onDark ? 'text-[color:var(--ed-orange)]' : 'text-[color:var(--ed-maroon-700)]'}`}
    >
      {children}
    </em>
  )
}

export const H2_SIZE = { fontSize: 'clamp(2.25rem, 6vw, 4rem)' }
