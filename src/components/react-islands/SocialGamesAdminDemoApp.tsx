import { useEffect, useState } from "react";
import { SG_ADMIN_NAV, sgAdminDemoHref, sgAdminDemoLoginHref, type SgViewId } from "@/lib/sg-admin-demo-nav";
import { clearSgAdminDemoSession, isSgAdminDemoLoggedIn } from "@/lib/sg-admin-demo-auth";
import {
  sgDemoAddSession,
  sgDemoAudit,
  sgDemoBookingsToday,
  sgDemoContentDraft,
  sgDemoDashboard,
  sgDemoGuests,
  sgDemoPublishContent,
  sgDemoSaveContentDraft,
  sgDemoSearchBookings,
  sgDemoSessions,
  sgDemoToggleSessionClosed,
  type SgDemoAudit,
  type SgDemoBooking,
  type SgDemoDashboard,
  type SgDemoGuest,
  type SgDemoSession,
} from "@/lib/sg-admin-demo-data";
import {
  AdminContent,
  AdminMain,
  AdminShell,
  AdminSidebar,
  AdminTopBar,
  Badge,
  Button,
  Card,
  CardHeader,
  Input,
  Kpi,
  KpiGrid,
  Table,
  Td,
  Th,
} from "@/components/ui/admin-primitives";
import { cn } from "@/lib/utils";

const TITLES: Record<SgViewId, string> = {
  dashboard: "Social Games Admin (demo)",
  bookings: "Bookings",
  slots: "Sessions",
  members: "Guests",
  content: "Content",
  audit: "Audit log",
};

export default function SocialGamesAdminDemoApp({ view }: { view: SgViewId }) {
  const [authOk, setAuthOk] = useState(false);
  const [dash, setDash] = useState<SgDemoDashboard | null>(null);
  const [bookings, setBookings] = useState<SgDemoBooking[]>([]);
  const [sessions, setSessions] = useState<SgDemoSession[]>([]);
  const [searchQ, setSearchQ] = useState({ phone: "", name: "", date: "", id: "" });
  const [sessionForm, setSessionForm] = useState({ id: "", date: "", time: "19:00", capacity: 8 });
  const [contentDraft, setContentDraft] = useState("");
  const [guests, setGuests] = useState<SgDemoGuest[]>([]);
  const [guestQ, setGuestQ] = useState("");
  const [audit, setAudit] = useState<SgDemoAudit[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isSgAdminDemoLoggedIn()) {
      window.location.replace(sgAdminDemoLoginHref());
      return;
    }
    setAuthOk(true);
    refresh(view);
  }, [view]);

  function refresh(v: SgViewId) {
    if (v === "dashboard") setDash(sgDemoDashboard());
    if (v === "bookings") setBookings(sgDemoBookingsToday());
    if (v === "slots") setSessions(sgDemoSessions());
    if (v === "content") setContentDraft(JSON.stringify(sgDemoContentDraft(), null, 2));
    if (v === "members") setGuests(sgDemoGuests(""));
    if (v === "audit") setAudit(sgDemoAudit());
  }

  if (!authOk) return null;

  return (
    <AdminShell>
      <AdminSidebar>
        <div className="border-b border-zinc-200 px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Social Games</p>
          <p className="text-sm font-semibold">Session admin · demo</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-2">
          {SG_ADMIN_NAV.map((item) => (
            <a
              key={item.id}
              href={sgAdminDemoHref(item.id)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                view === item.id ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100",
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <motionSignOut />
      </AdminSidebar>
      <AdminMain>
        <AdminTopBar title={TITLES[view]} />
        <AdminContent>
          <p className="mb-4 rounded-md border border-dashed border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-600">
            Static demo — sample data in browser memory only. No API or database.
          </p>
          {msg ? <p className="mb-3 text-sm text-emerald-700">{msg}</p> : null}

          {view === "dashboard" && dash ? (
            <KpiGrid>
              <Kpi label="Today's bookings" value={dash.todayBookings} />
              <Kpi label="Upcoming" value={dash.upcomingBookings} />
              <Kpi label="Guests" value={dash.userCount} />
            </KpiGrid>
          ) : null}

          {view === "bookings" ? (
            <div className="space-y-4">
              <Card>
                <CardHeader title="Search" />
                <div className="grid gap-2 p-4 sm:grid-cols-4">
                  <Input placeholder="Phone" value={searchQ.phone} onChange={(e) => setSearchQ((s) => ({ ...s, phone: e.target.value }))} />
                  <Input placeholder="Name" value={searchQ.name} onChange={(e) => setSearchQ((s) => ({ ...s, name: e.target.value }))} />
                  <Input type="date" value={searchQ.date} onChange={(e) => setSearchQ((s) => ({ ...s, date: e.target.value }))} />
                  <Input placeholder="ID" value={searchQ.id} onChange={(e) => setSearchQ((s) => ({ ...s, id: e.target.value }))} />
                </div>
                <div className="flex gap-2 px-4 pb-4">
                  <Button
                    onClick={() => {
                      setBookings(sgDemoSearchBookings(searchQ));
                    }}
                  >
                    Search
                  </Button>
                  <Button variant="outline" onClick={() => setBookings(sgDemoBookingsToday())}>
                    Today
                  </Button>
                </div>
              </Card>
              <Card>
                <CardHeader title="Bookings" />
                <Table>
                  <thead>
                    <tr>
                      <Th>ID</Th>
                      <Th>Date</Th>
                      <Th>Guest</Th>
                      <Th>Seats</Th>
                      <Th>Status</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <Td>{b.id}</Td>
                        <Td>
                          {b.date} {b.time}
                        </Td>
                        <Td>
                          {b.guestName} (+{b.dialCode} {b.phone})
                        </Td>
                        <Td>{b.partySize}</Td>
                        <Td>
                          <Badge>{b.bookingStatus}</Badge>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            </div>
          ) : null}

          {view === "slots" ? (
            <Card>
              <CardHeader title="Sessions" description="Add dates, close sessions, change capacity (demo — in memory)" />
              <div className="grid gap-2 p-4 sm:grid-cols-5">
                <Input placeholder="Session id" value={sessionForm.id} onChange={(e) => setSessionForm((s) => ({ ...s, id: e.target.value }))} />
                <Input type="date" value={sessionForm.date} onChange={(e) => setSessionForm((s) => ({ ...s, date: e.target.value }))} />
                <Input value={sessionForm.time} onChange={(e) => setSessionForm((s) => ({ ...s, time: e.target.value }))} />
                <Input
                  type="number"
                  value={sessionForm.capacity}
                  onChange={(e) => setSessionForm((s) => ({ ...s, capacity: Number(e.target.value) }))}
                />
                <Button
                  onClick={() => {
                    sgDemoAddSession(sessionForm);
                    setSessions(sgDemoSessions());
                    setMsg("Session added (demo)");
                  }}
                >
                  Add session
                </Button>
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th>ID</Th>
                    <Th>Date</Th>
                    <Th>Cap</Th>
                    <Th>Booked</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s.id}>
                      <Td>{s.id}</Td>
                      <Td>
                        {s.date} {s.time}
                      </Td>
                      <Td>{s.capacity}</Td>
                      <Td>{s.booked}</Td>
                      <Td>
                        <Button
                          variant="outline"
                          onClick={() => {
                            sgDemoToggleSessionClosed(s.id);
                            setSessions(sgDemoSessions());
                          }}
                        >
                          {s.closed ? "Open" : "Close"}
                        </Button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {view === "members" ? (
            <Card>
              <CardHeader title="Guest lookup" />
              <div className="p-4">
                <Input value={guestQ} onChange={(e) => setGuestQ(e.target.value)} placeholder="Phone or name" />
                <Button
                  className="mt-2"
                  onClick={() => {
                    setGuests(sgDemoGuests(guestQ));
                  }}
                >
                  Search
                </Button>
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Phone</Th>
                  </tr>
                </thead>
                <tbody>
                  {guests.map((g, i) => (
                    <tr key={i}>
                      <Td>{g.displayName}</Td>
                      <Td>
                        +{g.dialCode} {g.phone}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {view === "content" ? (
            <Card>
              <CardHeader title="Draft → publish" description="Draft hidden on /social-games until publish (live UAT only)" />
              <textarea
                className="m-4 min-h-48 w-[calc(100%-2rem)] rounded-md border border-zinc-300 p-3 font-mono text-xs"
                value={contentDraft}
                onChange={(e) => setContentDraft(e.target.value)}
              />
              <div className="flex gap-2 px-4 pb-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    try {
                      const payload = JSON.parse(contentDraft) as Record<string, unknown>;
                      sgDemoSaveContentDraft(payload);
                      setMsg("Draft saved (demo)");
                    } catch {
                      setMsg(null);
                      window.alert("Invalid JSON");
                    }
                  }}
                >
                  Save draft
                </Button>
                <Button
                  onClick={() => {
                    sgDemoPublishContent();
                    setMsg("Published (demo — no guest API)");
                  }}
                >
                  Publish
                </Button>
              </div>
            </Card>
          ) : null}

          {view === "audit" ? (
            <Card>
              <CardHeader title="Audit" />
              <Table>
                <thead>
                  <tr>
                    <Th>When</Th>
                    <Th>Who</Th>
                    <Th>Action</Th>
                  </tr>
                </thead>
                <tbody>
                  {audit.map((a) => (
                    <tr key={a.createdAt + a.action}>
                      <Td>{new Date(a.createdAt).toLocaleString()}</Td>
                      <Td>{a.actorLabel}</Td>
                      <Td>{a.action}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}
        </AdminContent>
      </AdminMain>
    </AdminShell>
  );
}

function motionSignOut() {
  return (
    <div className="border-t border-zinc-200 p-3">
      <Button
        variant="ghost"
        className="w-full"
        onClick={() => {
          clearSgAdminDemoSession();
          window.location.href = sgAdminDemoLoginHref();
        }}
      >
        Sign out
      </Button>
    </div>
  );
}