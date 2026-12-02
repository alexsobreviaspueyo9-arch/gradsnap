// Objection reply templates, section 3. Editable in the compose box before the
// human sends; these are the starting points for the three objections we hear
// most. Pure data — no network, no DB.

export type ObjectionTemplate = { id: string; label: string; reply: string }

export const OBJECTION_TEMPLATES: ObjectionTemplate[] = [
  {
    id: 'commission',
    label: 'The commission is too high',
    reply:
      "Totally fair. The 15% only applies to bookings GradSnap sends you — your own clients stay 100% yours. Most photographers treat it as paid marketing for grad season, since those are new clients you weren't going to reach otherwise.",
  },
  {
    id: 'losing_clients',
    label: "I'll lose my clients to the platform",
    reply:
      "The opposite, actually — the booking is between you and the student, you keep their contact details, and you're free to rebook them directly next time. GradSnap is just how the first graduation booking finds you.",
  },
  {
    id: 'time',
    label: "I don't have time to set this up",
    reply:
      "Setup is about 15 minutes: add a few portfolio photos, your rate, and your open dates. I'm happy to hop on a 10-minute call and walk you through it, or even draft your profile for you to approve.",
  },
]
