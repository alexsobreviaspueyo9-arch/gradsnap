// Pure diff between the draft and the message a human actually sent. Stored on
// each draft_feedback row so the learning step (and a curious admin) can see
// exactly what changed. Line-level LCS: unchanged lines are prefixed "  ",
// removed "- ", added "+ ".

export type DiffResult = { changed: boolean; diff: string }

export function diffText(original: string, final: string): DiffResult {
  if (original === final) return { changed: false, diff: '' }
  return { changed: true, diff: lcsDiff(original.split('\n'), final.split('\n')).join('\n') }
}

function lcsDiff(a: string[], b: string[]): string[] {
  const n = a.length
  const m = b.length
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const out: string[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push(`  ${a[i]}`)
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push(`- ${a[i]}`)
      i++
    } else {
      out.push(`+ ${b[j]}`)
      j++
    }
  }
  while (i < n) out.push(`- ${a[i++]}`)
  while (j < m) out.push(`+ ${b[j++]}`)
  return out
}
