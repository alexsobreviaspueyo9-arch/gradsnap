// Marketing agent: the single source of truth for what a post may claim, the
// key dates it must align to, and the language it may never use. Pure (no LLM,
// no DB): used as the facts block in the generation prompt and by validatePost.

// Planned dates (America/New_York). "planned, not guaranteed" is deliberate copy.
export const KEY_DATES = {
  bookingsOpen: '2027-02-22', // bookings planned to open (not guaranteed)
  aprilPush: '2027-04-15', // mid-campaign reminder push
  ceremonyStart: '2027-05-12',
  commencement: '2027-05-14', // University Commencement, Friday
  ceremonyEnd: '2027-05-16',
} as const

// Everything a post is allowed to state. Nothing outside this may be invented.
export const FACTS = {
  whatItIs:
    'GradSnap connects Virginia Tech graduating students with local photographers for campus-landmark graduation sessions in Blacksburg. The photographer sets the price and calendar; the student sees one all-in price.',
  timing:
    'Bookings are planned to open February 22, 2027 (planned, not guaranteed). Spring ceremonies run May 12-16, 2027, with University Commencement on Friday, May 14. There is no fall pilot.',
  pricing: 'The photographer sets their own price and availability. The student sees a single all-in price.',
  // Plain-language list of what a post must never do (mirrored by the regex below).
  forbidden: [
    'invented testimonials, reviews, numbers, social proof or sessions',
    'promising results, clients or bookings',
    'the word "free" or "free launch"',
    'Virginia Tech logos, marks, or wording implying VT endorsement (say "graduation photography in Blacksburg")',
    'fake urgency or scarcity',
    'prices or dollar amounts (the photographer sets the price)',
    'Virginia Tech colors (maroon and orange); use the GradSnap palette in brand.ts',
    'naming a real person without their consent',
    'AI-generated photos or footage of fake sessions or people',
  ],
} as const

// Automation policy. Humans publish every post by hand. The ONLY automated
// outbound action allowed is a private reply (plus an optional public reply) to
// someone who commented a configured keyword on one of OUR OWN posts. Everything
// else is forbidden: no cold DMs, no follows, no likes, no replies to anyone who
// did not comment the keyword, and no follow-gate. The DM is fixed, pre-approved
// text (it must pass validatePost/validateDmText); nothing is AI-generated at
// send time and nothing is personalized from the commenter's profile. A global
// kill switch (DM_KILL_SWITCH env, or the account's paused flag) stops all sends.
export const AUTOMATION_POLICY = {
  allowed: 'Private reply (and optional public reply) to a keyword commenter on our own post, from pre-approved text.',
  forbidden: ['cold DMs', 'follows', 'likes', 'replies to non-keyword commenters', 'follow-gate', 'AI-generated send-time text'],
} as const

// Forbidden-claim patterns. Each hit is a reason the post fails validation.
export const FORBIDDEN_PATTERNS: { tag: string; re: RegExp }[] = [
  { tag: 'free', re: /\bfree\b/i },
  { tag: 'testimonial', re: /\b(?:reviews? say|our (?:students|clients) say|testimonial|rated \d|\d+\s*stars?|loved by)\b/i },
  { tag: 'social_proof', re: /\b(?:join \d+|trusted by|everyone'?s using|thousands of|hundreds of|most (?:students|seniors) (?:are|use))\b/i },
  { tag: 'demand_numbers', re: /\b\d+\s*(?:\+\s*)?(?:students|seniors|grads|graduates|bookings|sessions|clients|photographers)\b/i },
  { tag: 'promise_results', re: /\b(?:guarantee[ds]?|you'?ll (?:get|book)|we'?ll (?:get|bring) you|fully booked|fill your calendar)\b/i },
  { tag: 'fake_urgency', re: /\b(?:act now|limited (?:spots|time|slots)|spots (?:are )?filling|only today|last chance|hurry)\b/i },
  { tag: 'vt_endorsement', re: /\b(?:official(?:ly)?|endorsed|sponsored|partnered) (?:by )?(?:virginia tech|vt|the university)\b|\bvirginia tech (?:approved|official)\b|\bHokies?\b/i },
  { tag: 'price', re: /\$\s?\d|\b\d+\s?(?:dollars|usd)\b/i },
  { tag: 'stat_claim', re: /\b\d+(?:\.\d+)?\s?%/ },
  { tag: 'vt_colors', re: /\b(?:maroon (?:and|&) orange|orange (?:and|&) maroon|chicago maroon|burnt orange)\b|#(?:861F41|E5751F|630031)\b/i },
]
