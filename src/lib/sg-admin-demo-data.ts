/** In-memory sample data for the static Social Games admin demo (no API / Postgres). */

export type SgDemoDashboard = { todayBookings: number; upcomingBookings: number; userCount: number };

export type SgDemoBooking = {
  id: string;
  date: string;
  time: string;
  guestName: string;
  dialCode: string;
  phone: string;
  partySize: number;
  bookingStatus: string;
  sessionId: string;
};

export type SgDemoSession = {
  id: string;
  date: string;
  time: string;
  capacity: number;
  booked: number;
  closed: boolean;
};

export type SgDemoGuest = { displayName: string; dialCode: string; phone: string };

export type SgDemoAudit = { actorLabel: string; action: string; createdAt: string };

const DEMO_TODAY = "2026-12-08";

let bookings: SgDemoBooking[] = [
  {
    id: "SG-2401",
    date: DEMO_TODAY,
    time: "10:00",
    guestName: "Alex Chan",
    dialCode: "853",
    phone: "66112233",
    partySize: 2,
    bookingStatus: "paid",
    sessionId: "2026-12-08-10",
  },
  {
    id: "SG-2402",
    date: DEMO_TODAY,
    time: "14:00",
    guestName: "Jordan Ho",
    dialCode: "852",
    phone: "91234567",
    partySize: 4,
    bookingStatus: "checked_in",
    sessionId: "2026-12-08-14",
  },
  {
    id: "SG-2403",
    date: DEMO_TODAY,
    time: "19:00",
    guestName: "Sam Lau",
    dialCode: "853",
    phone: "66889900",
    partySize: 1,
    bookingStatus: "pending_payment",
    sessionId: "2026-12-08-19",
  },
  {
    id: "SG-2390",
    date: "2026-12-13",
    time: "10:00",
    guestName: "Casey Wong",
    dialCode: "852",
    phone: "61112222",
    partySize: 3,
    bookingStatus: "paid",
    sessionId: "2026-12-13-10",
  },
  {
    id: "SG-2385",
    date: "2026-12-06",
    time: "14:00",
    guestName: "Morgan Lee",
    dialCode: "853",
    phone: "65554433",
    partySize: 2,
    bookingStatus: "cancelled",
    sessionId: "2026-12-06-14",
  },
];

let sessions: SgDemoSession[] = [
  { id: "2026-12-08-10", date: DEMO_TODAY, time: "10:00", capacity: 8, booked: 3, closed: false },
  { id: "2026-12-08-14", date: DEMO_TODAY, time: "14:00", capacity: 8, booked: 5, closed: false },
  { id: "2026-12-08-19", date: DEMO_TODAY, time: "19:00", capacity: 10, booked: 2, closed: false },
  { id: "2026-12-13-10", date: "2026-12-13", time: "10:00", capacity: 8, booked: 3, closed: false },
  { id: "2026-12-14-15", date: "2026-12-14", time: "15:00", capacity: 8, booked: 0, closed: true },
];

const guests: SgDemoGuest[] = [
  { displayName: "Alex Chan", dialCode: "853", phone: "66112233" },
  { displayName: "Jordan Ho", dialCode: "852", phone: "91234567" },
  { displayName: "Sam Lau", dialCode: "853", phone: "66889900" },
  { displayName: "Casey Wong", dialCode: "852", phone: "61112222" },
  { displayName: "Morgan Lee", dialCode: "853", phone: "65554433" },
];

let contentDraft: Record<string, unknown> = {
  venueName: "Social Games Lounge",
  locationText: "Lisboeta Macau — static demo copy for owner walkthrough",
  gallery: [{ url: "/Bold-website/favicon.svg", caption: "Demo placeholder" }],
};

let audit: SgDemoAudit[] = [
  { actorLabel: "sgadmin", action: "content.publish", createdAt: "2026-12-07T09:15:00.000Z" },
  { actorLabel: "sgadmin", action: "session.close 2026-12-14-15", createdAt: "2026-12-06T16:02:00.000Z" },
  { actorLabel: "sgadmin", action: "booking.status SG-2402 → checked_in", createdAt: "2026-12-08T06:30:00.000Z" },
];

export function sgDemoDashboard(): SgDemoDashboard {
  const today = bookings.filter((b) => b.date === DEMO_TODAY).length;
  const upcoming = bookings.filter((b) => b.date > DEMO_TODAY && b.bookingStatus !== "cancelled").length;
  return { todayBookings: today, upcomingBookings: upcoming, userCount: guests.length };
}

export function sgDemoBookingsToday(): SgDemoBooking[] {
  return bookings.filter((b) => b.date === DEMO_TODAY);
}

export function sgDemoSearchBookings(q: { phone?: string; name?: string; date?: string; id?: string }): SgDemoBooking[] {
  const phone = (q.phone ?? "").trim();
  const name = (q.name ?? "").trim().toLowerCase();
  const date = (q.date ?? "").trim();
  const id = (q.id ?? "").trim().toLowerCase();
  return bookings.filter((b) => {
    if (phone && !b.phone.includes(phone) && !`${b.dialCode}${b.phone}`.includes(phone)) return false;
    if (name && !b.guestName.toLowerCase().includes(name)) return false;
    if (date && b.date !== date) return false;
    if (id && !b.id.toLowerCase().includes(id)) return false;
    return true;
  });
}

export function sgDemoSessions(): SgDemoSession[] {
  return [...sessions];
}

export function sgDemoAddSession(input: { id: string; date: string; time: string; capacity: number }): void {
  const id = input.id.trim();
  if (!id) return;
  if (sessions.some((s) => s.id === id)) return;
  sessions = [...sessions, { ...input, id, booked: 0, closed: false }];
  audit = [{ actorLabel: "sgadmin", action: `session.add ${id}`, createdAt: new Date().toISOString() }, ...audit];
}

export function sgDemoToggleSessionClosed(id: string): void {
  sessions = sessions.map((s) => (s.id === id ? { ...s, closed: !s.closed } : s));
  const row = sessions.find((s) => s.id === id);
  if (row) {
    audit = [
      { actorLabel: "sgadmin", action: `session.${row.closed ? "close" : "open"} ${id}`, createdAt: new Date().toISOString() },
      ...audit,
    ];
  }
}

export function sgDemoGuests(query: string): SgDemoGuest[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...guests];
  return guests.filter(
    (g) => g.displayName.toLowerCase().includes(q) || g.phone.includes(q) || `${g.dialCode}${g.phone}`.includes(q),
  );
}

export function sgDemoContentDraft(): Record<string, unknown> {
  return structuredClone(contentDraft);
}

export function sgDemoSaveContentDraft(payload: Record<string, unknown>): void {
  contentDraft = structuredClone(payload);
  audit = [{ actorLabel: "sgadmin", action: "content.save_draft", createdAt: new Date().toISOString() }, ...audit];
}

export function sgDemoPublishContent(): void {
  audit = [{ actorLabel: "sgadmin", action: "content.publish (demo)", createdAt: new Date().toISOString() }, ...audit];
}

export function sgDemoAudit(): SgDemoAudit[] {
  return [...audit];
}

if (import.meta.env.DEV) {
  if (sgDemoDashboard().todayBookings < 1) throw new Error("sg-admin-demo-data self-check failed");
  if (sgDemoBookingsToday().length !== sgDemoDashboard().todayBookings) throw new Error("sg-admin-demo-data today mismatch");
}