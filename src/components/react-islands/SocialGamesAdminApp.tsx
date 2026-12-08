import { useEffect, useState } from "react";
import { SG_ADMIN_NAV, sgAdminHref, type SgViewId } from "@/lib/admin-nav";
import { apiEnabled } from "@/lib/api-client";
import { isSgAdminLoggedIn, sgAdminApiFetch, clearSgAdminToken } from "@/lib/sg-api-client";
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
  Label,
  Table,
  Td,
  Th,
} from "@/components/ui/admin-primitives";
import { cn, withBase } from "@/lib/utils";

type Dashboard = { todayBookings: number; upcomingBookings: number; userCount: number };
type SgBooking = {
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

const TITLES: Record<SgViewId, string> = {
  dashboard: "Social Games Admin",
  bookings: "Bookings",
  slots: "Sessions",
  members: "Guests",
  content: "Content",
  audit: "Audit log",
};

const STATUSES = ["pending_payment", "paid", "cancelled", "no_show", "checked_in"] as const;

export default function SocialGamesAdminApp({ view }: { view: SgViewId }) {
  const [ready, setReady] = useState(false);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [bookings, setBookings] = useState<SgBooking[]>([]);
  const [sessions, setSessions] = useState<{ id: string; date: string; time: string; capacity: number; booked: number; closed: boolean }[]>([]);
  const [searchQ, setSearchQ] = useState({ phone: "", name: "", date: "", id: "" });
  const [sessionForm, setSessionForm] = useState({ id: "", date: "", time: "19:00", capacity: 8 });
  const [contentDraft, setContentDraft] = useState("");
  const [guests, setGuests] = useState<{ displayName: string; dialCode: string; phone: string }[]>([]);
  const [guestQ, setGuestQ] = useState("");
  const [audit, setAudit] = useState<{ actorLabel: string; action: string; createdAt: string }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isSgAdminLoggedIn()) {
      window.location.replace(withBase("/social-games-admin/login"));
      return;
    }
    if (!apiEnabled()) {
      setReady(true);
      return;
    }
    void load(view);
    setReady(true);
  }, [view]);

  async function load(v: SgViewId) {
    if (v === "dashboard") setDash(await sgAdminApiFetch("/social-games/admin/dashboard"));
    if (v === "bookings") setBookings(await sgAdminApiFetch("/social-games/admin/bookings/today"));
    if (v === "slots") setSessions(await sgAdminApiFetch("/social-games/admin/sessions"));
    if (v === "content") {
      const draft = await sgAdminApiFetch<Record<string, unknown>>("/social-games/admin/content/draft");
      setContentDraft(JSON.stringify(draft, null, 2));
    }
    if (v === "audit") setAudit(await sgAdminApiFetch("/social-games/admin/audit"));
  }

  if (!ready) return <p className="p-6 text-sm">Loading…</p>;

  if (!apiEnabled()) {
    return (
      <AdminShell>
        <AdminMain>
          <AdminTopBar title="Social Games Admin" />
          <AdminContent>
            <Card className="p-6 text-sm">Configure PUBLIC_API_BASE and docker compose for UAT.</Card>
          </AdminContent>
        </AdminMain>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <AdminSidebar>
        <div className="border-b border-zinc-200 px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">Social Games</p>
          <p className="text-sm font-semibold">Session admin</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-2">
          {SG_ADMIN_NAV.map((item) => (
            <a
              key={item.id}
              href={sgAdminHref(item.id)}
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
          {msg ? <p className="mb-3 text-sm text-red-600">{msg}</p> : null}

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
                    onClick={async () => {
                      const q = new URLSearchParams(searchQ as Record<string, string>);
                      setBookings(await sgAdminApiFetch(`/social-games/admin/bookings/search?${q}`));
                    }}
                  >
                    Search
                  </Button>
                  <Button variant="outline" onClick={() => void load("bookings")}>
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
                      <Th />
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
                          <Badge>{b.bookingStatus === "pending_payment" ? "待付款" : b.bookingStatus}</Badge>
                        </Td>
                        <Td>
                          {b.bookingStatus === "pending_payment" ? (
                            <Button
                              onClick={async () => {
                                setMsg(null);
                                try {
                                  await sgAdminApiFetch(`/social-games/admin/bookings/${b.id}/confirm-payment`, {
                                    method: "POST",
                                  });
                                  const hasFilter = Boolean(searchQ.phone || searchQ.name || searchQ.date || searchQ.id);
                                  if (hasFilter) {
                                    const q = new URLSearchParams(searchQ as Record<string, string>);
                                    setBookings(await sgAdminApiFetch(`/social-games/admin/bookings/search?${q}`));
                                  } else {
                                    setBookings(await sgAdminApiFetch("/social-games/admin/bookings/today"));
                                  }
                                } catch (e) {
                                  const text = e instanceof Error ? e.message : "Confirm failed";
                                  setMsg(text.includes("位置不足") ? `${text} — 請聯絡客人` : text);
                                }
                              }}
                            >
                              確認收款
                            </Button>
                          ) : null}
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
              <CardHeader title="Sessions" description="Add dates, close sessions, change capacity" />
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
                  onClick={async () => {
                    await sgAdminApiFetch("/social-games/admin/sessions", {
                      method: "POST",
                      body: JSON.stringify(sessionForm),
                    });
                    setSessions(await sgAdminApiFetch("/social-games/admin/sessions"));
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
                          onClick={async () => {
                            await sgAdminApiFetch(`/social-games/admin/sessions/${s.id}`, {
                              method: "PATCH",
                              body: JSON.stringify({ closed: !s.closed }),
                            });
                            setSessions(await sgAdminApiFetch("/social-games/admin/sessions"));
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
                  onClick={async () => {
                    setGuests(await sgAdminApiFetch(`/social-games/admin/guests?q=${encodeURIComponent(guestQ)}`));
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
              <CardHeader title="Draft → publish" description="Draft hidden on /social-games until publish" />
              <textarea
                className="m-4 min-h-48 w-[calc(100%-2rem)] rounded-md border border-zinc-300 p-3 font-mono text-xs"
                value={contentDraft}
                onChange={(e) => setContentDraft(e.target.value)}
              />
              <div className="flex gap-2 px-4 pb-4">
                <Button
                  variant="outline"
                  onClick={async () => {
                    const payload = JSON.parse(contentDraft) as unknown;
                    await sgAdminApiFetch("/social-games/admin/content/draft", {
                      method: "PUT",
                      body: JSON.stringify(payload),
                    });
                    setMsg("Draft saved");
                  }}
                >
                  Save draft
                </Button>
                <Button
                  onClick={async () => {
                    await sgAdminApiFetch("/social-games/admin/content/publish", { method: "POST" });
                    setMsg("Published to UAT guest content API");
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
          clearSgAdminToken();
          window.location.href = withBase("/social-games-admin/login");
        }}
      >
        Sign out
      </Button>
    </div>
  );
}