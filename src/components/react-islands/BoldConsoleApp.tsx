import { useEffect, useMemo, useState } from "react";
import { ADMIN_NAV_ITEMS, ADMIN_TITLES, adminHref, type ViewId } from "@/lib/admin-nav";
import { apiEnabled, staffApiFetch } from "@/lib/api-client";
import { getStaffSession, isStaffLoggedIn, staffLogout } from "@/lib/auth-client";
import AdminCms from "@/components/react-islands/AdminCms";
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
import { cn } from "@/lib/utils";
import { withBase } from "@/lib/utils";

type Dashboard = { todayBookings: number; upcomingBookings: number; userCount: number };
type Booking = {
  id: string;
  date: string;
  time: string;
  courtId: number;
  guestName: string;
  dialCode: string | null;
  phone: string | null;
  partySize: number;
  bookingStatus: string;
};

const STATUSES = ["pending_payment", "paid", "cancelled", "no_show", "checked_in"] as const;

export default function BoldConsoleApp({ view }: { view: ViewId }) {
  const [ready, setReady] = useState(false);
  const [dash, setDash] = useState<Dashboard | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [searchQ, setSearchQ] = useState({ phone: "", name: "", date: "", id: "" });
  const [createForm, setCreateForm] = useState({
    date: "",
    time: "18:00",
    courtId: 1,
    guestName: "",
    dialCode: "852",
    phone: "",
    partySize: 1,
    bookingStatus: "pending_payment" as (typeof STATUSES)[number],
  });
  const [editId, setEditId] = useState<string | null>(null);
  const [slots, setSlots] = useState<{ date: string; time: string; courtId: number; closed: boolean }[]>([]);
  const [slotForm, setSlotForm] = useState({ date: "", time: "18:00", courtId: 1, closed: true });
  const [members, setMembers] = useState<{ id: string; surname: string; givenName: string; dialCode: string; phone: string }[]>([]);
  const [memberQ, setMemberQ] = useState("");
  const [audit, setAudit] = useState<{ actorLabel: string; action: string; entityType: string; createdAt: string }[]>([]);
  const [staffAdmins, setStaffAdmins] = useState<{ id: string; dialCode: string; phone: string; role: string }[]>([]);
  const [resetPwd, setResetPwd] = useState({ id: "", password: "" });
  const [msg, setMsg] = useState<string | null>(null);

  const session = getStaffSession();

  useEffect(() => {
    if (!isStaffLoggedIn()) {
      window.location.replace(withBase("/console/login"));
      return;
    }
    if (!apiEnabled()) {
      setReady(true);
      return;
    }
    void refresh(view);
    setReady(true);
  }, [view]);

  async function refresh(v: ViewId) {
    if (!apiEnabled()) return;
    try {
      if (v === "dashboard" || v === "bookings") {
        setDash(await staffApiFetch<Dashboard>("/bookings/admin/dashboard"));
      }
      if (v === "bookings") {
        setBookings(await staffApiFetch<Booking[]>("/bookings/admin/today"));
      }
      if (v === "slots") {
        setSlots(await staffApiFetch("/bookings/admin/slots"));
      }
      if (v === "members") {
        const rows = await staffApiFetch<{ id: string; surname: string; givenName: string; dialCode: string; phone: string }[]>(
          "/admin/members",
        );
        setMembers(rows);
      }
      if (v === "audit") {
        setAudit(await staffApiFetch("/bookings/admin/audit"));
      }
      if (v === "settings") {
        setStaffAdmins(await staffApiFetch("/admin/staff"));
      }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Load failed");
    }
  }

  async function runSearch() {
    const q = new URLSearchParams();
    if (searchQ.phone) q.set("phone", searchQ.phone);
    if (searchQ.name) q.set("name", searchQ.name);
    if (searchQ.date) q.set("date", searchQ.date);
    if (searchQ.id) q.set("id", searchQ.id);
    setBookings(await staffApiFetch(`/bookings/admin/search?${q}`));
  }

  const filteredMembers = useMemo(() => {
    const q = memberQ.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.phone.includes(q) ||
        m.dialCode.includes(q) ||
        `${m.surname}${m.givenName}`.toLowerCase().includes(q.replace(/\s/g, "")),
    );
  }, [members, memberQ]);

  if (!ready) {
    return <p className="p-6 text-sm text-zinc-500">Loading…</p>;
  }

  if (!apiEnabled()) {
    return (
      <AdminShell>
        <AdminMain>
          <AdminTopBar title="BOLD Console" />
          <AdminContent>
            <Card className="p-6">
              <p className="text-sm text-zinc-700">
                Set <code className="rounded bg-zinc-100 px-1">PUBLIC_API_BASE</code> in <code>.env</code> and run{" "}
                <code>docker compose up</code> for UAT admin (Cut 2026-12-08b).
              </p>
            </Card>
          </AdminContent>
        </AdminMain>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <AdminSidebar>
        <div className="border-b border-zinc-200 px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-zinc-500">BOLD</p>
          <p className="text-sm font-semibold text-zinc-900">Court admin</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-2">
          {ADMIN_NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={adminHref(item.id)}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                view === item.id ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100",
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="border-t border-zinc-200 p-3 text-xs text-zinc-500">
          {session ? `+${session.dialCode} ${session.phone}` : ""}
          <Button variant="ghost" className="mt-2 w-full" onClick={() => staffLogout()}>
            Sign out
          </Button>
        </div>
      </AdminSidebar>
      <AdminMain>
        <AdminTopBar title={ADMIN_TITLES[view]} />
        <AdminContent>
          {msg ? <p className="mb-4 text-sm text-red-600">{msg}</p> : null}

          {view === "dashboard" && dash ? (
            <>
              <KpiGrid>
                <Kpi label="Today's bookings" value={dash.todayBookings} />
                <Kpi label="Upcoming" value={dash.upcomingBookings} />
                <Kpi label="Users" value={dash.userCount} />
              </KpiGrid>
              <Card className="mt-6">
                <CardHeader title="Quick actions" description="BOLD-only metrics; Social Games has a separate admin." />
                <div className="flex flex-wrap gap-2 p-4">
                  <a href={adminHref("bookings")}>
                    <Button>Search bookings</Button>
                  </a>
                  <a href={adminHref("slots")}>
                    <Button variant="outline">
                      Manage slots
                    </Button>
                  </a>
                </div>
              </Card>
            </>
          ) : null}

          {view === "bookings" ? (
            <div className="space-y-6">
              <Card>
                <CardHeader title="Search" />
                <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <Label>Phone</Label>
                    <Input value={searchQ.phone} onChange={(e) => setSearchQ((s) => ({ ...s, phone: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Name</Label>
                    <Input value={searchQ.name} onChange={(e) => setSearchQ((s) => ({ ...s, name: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Date</Label>
                    <Input type="date" value={searchQ.date} onChange={(e) => setSearchQ((s) => ({ ...s, date: e.target.value }))} />
                  </div>
                  <div>
                    <Label>Booking ID</Label>
                    <Input value={searchQ.id} onChange={(e) => setSearchQ((s) => ({ ...s, id: e.target.value }))} />
                  </div>
                </div>
                <div className="flex gap-2 px-4 pb-4">
                  <Button onClick={() => void runSearch()}>Search</Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchQ({ phone: "", name: "", date: "", id: "" });
                      void staffApiFetch<Booking[]>("/bookings/admin/today").then(setBookings);
                    }}
                  >
                    Today (Asia/Shanghai)
                  </Button>
                </div>
              </Card>

              <Card>
                <CardHeader title="Create booking" />
                <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {(
                    [
                      ["date", "date", createForm.date],
                      ["time", "text", createForm.time],
                      ["guestName", "text", createForm.guestName],
                      ["dialCode", "text", createForm.dialCode],
                      ["phone", "text", createForm.phone],
                    ] as const
                  ).map(([key, type, val]) => (
                    <div key={key}>
                      <Label>{key}</Label>
                      <Input
                        type={type}
                        value={val}
                        onChange={(e) => setCreateForm((f) => ({ ...f, [key]: e.target.value }))}
                      />
                    </div>
                  ))}
                  <div>
                    <Label>Court</Label>
                    <Input
                      type="number"
                      min={1}
                      max={8}
                      value={createForm.courtId}
                      onChange={(e) => setCreateForm((f) => ({ ...f, courtId: Number(e.target.value) }))}
                    />
                  </div>
                  <div>
                    <Label>Status</Label>
                    <select
                      className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                      value={createForm.bookingStatus}
                      onChange={(e) =>
                        setCreateForm((f) => ({ ...f, bookingStatus: e.target.value as (typeof STATUSES)[number] }))
                      }
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <Button
                    onClick={async () => {
                      try {
                        await staffApiFetch("/bookings/admin", {
                          method: "POST",
                          body: JSON.stringify(createForm),
                        });
                        setMsg("Booking created");
                        void refresh("bookings");
                      } catch (e) {
                        setMsg(e instanceof Error ? e.message : "Failed");
                      }
                    }}
                  >
                    Create
                  </Button>
                </div>
              </Card>

              <Card>
                <CardHeader title="Results" />
                <Table>
                  <thead>
                    <tr>
                      <Th>ID</Th>
                      <Th>Date</Th>
                      <Th>Time</Th>
                      <Th>Court</Th>
                      <Th>Guest</Th>
                      <Th>Status</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody>
                    {bookings.map((b) => (
                      <tr key={b.id}>
                        <Td>{b.id}</Td>
                        <Td>{b.date}</Td>
                        <Td>{b.time}</Td>
                        <Td>{b.courtId}</Td>
                        <Td>
                          {b.guestName}
                          {b.phone ? ` (+${b.dialCode} ${b.phone})` : ""}
                        </Td>
                        <Td>
                          <Badge>{b.bookingStatus}</Badge>
                        </Td>
                        <Td>
                          <Button variant="outline" onClick={() => setEditId(editId === b.id ? null : b.id)}>
                            Edit
                          </Button>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
                {editId ? (
                  <div className="border-t border-zinc-100 p-4">
                    <p className="mb-2 text-xs text-zinc-500">Editing {editId}</p>
                    <select
                      className="rounded-md border border-zinc-300 px-3 py-2 text-sm"
                      onChange={async (e) => {
                        try {
                          await staffApiFetch(`/bookings/admin/${editId}`, {
                            method: "PATCH",
                            body: JSON.stringify({ bookingStatus: e.target.value }),
                          });
                          void runSearch();
                        } catch (err) {
                          setMsg(err instanceof Error ? err.message : "Update failed");
                        }
                      }}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </Card>
            </div>
          ) : null}

          {view === "slots" ? (
            <Card>
              <CardHeader title="Close or open court slots" />
              <div className="grid gap-3 p-4 sm:grid-cols-4">
                <div>
                  <Label>Date</Label>
                  <Input type="date" value={slotForm.date} onChange={(e) => setSlotForm((s) => ({ ...s, date: e.target.value }))} />
                </div>
                <div>
                  <Label>Time</Label>
                  <Input value={slotForm.time} onChange={(e) => setSlotForm((s) => ({ ...s, time: e.target.value }))} />
                </div>
                <div>
                  <Label>Court</Label>
                  <Input
                    type="number"
                    value={slotForm.courtId}
                    onChange={(e) => setSlotForm((s) => ({ ...s, courtId: Number(e.target.value) }))}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={async () => {
                      await staffApiFetch("/bookings/admin/slots", { method: "POST", body: JSON.stringify(slotForm) });
                      setSlots(await staffApiFetch("/bookings/admin/slots"));
                    }}
                  >
                    Save slot
                  </Button>
                </div>
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Time</Th>
                    <Th>Court</Th>
                    <Th>Closed</Th>
                  </tr>
                </thead>
                <tbody>
                  {slots.map((s, i) => (
                    <tr key={i}>
                      <Td>{s.date}</Td>
                      <Td>{s.time}</Td>
                      <Td>{s.courtId}</Td>
                      <Td>{s.closed ? "Yes" : "No"}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {view === "members" ? (
            <Card>
              <CardHeader title="Member users (BOLD)" />
              <div className="p-4">
                <Label>Search phone or name</Label>
                <Input value={memberQ} onChange={(e) => setMemberQ(e.target.value)} />
              </div>
              <Table>
                <thead>
                  <tr>
                    <Th>Name</Th>
                    <Th>Phone</Th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.map((m) => (
                    <tr key={m.id}>
                      <Td>
                        {m.surname} {m.givenName}
                      </Td>
                      <Td>
                        +{m.dialCode} {m.phone}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {view === "content" ? <AdminCms /> : null}

          {view === "audit" ? (
            <Card>
              <CardHeader title="Change log" />
              <Table>
                <thead>
                  <tr>
                    <Th>When</Th>
                    <Th>Who</Th>
                    <Th>Action</Th>
                    <Th>Entity</Th>
                  </tr>
                </thead>
                <tbody>
                  {audit.map((a) => (
                    <tr key={a.createdAt + a.action}>
                      <Td>{new Date(a.createdAt).toLocaleString()}</Td>
                      <Td>{a.actorLabel}</Td>
                      <Td>{a.action}</Td>
                      <Td>{a.entityType}</Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </Card>
          ) : null}

          {view === "settings" ? (
            <Card>
              <CardHeader title="Reset admin password" description="Staff records stay separate; only admins sign in." />
              <div className="grid gap-3 p-4 sm:grid-cols-3">
                <div>
                  <Label>Admin account</Label>
                  <select
                    className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                    value={resetPwd.id}
                    onChange={(e) => setResetPwd((r) => ({ ...r, id: e.target.value }))}
                  >
                    <option value="">Select…</option>
                    {staffAdmins
                      .filter((s) => s.role === "admin")
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          +{s.dialCode} {s.phone}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <Label>New password</Label>
                  <Input
                    type="password"
                    value={resetPwd.password}
                    onChange={(e) => setResetPwd((r) => ({ ...r, password: e.target.value }))}
                  />
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={async () => {
                      await staffApiFetch(`/admin/staff/${resetPwd.id}/password`, {
                        method: "PATCH",
                        body: JSON.stringify({ password: resetPwd.password }),
                      });
                      setMsg("Password updated");
                    }}
                  >
                    Set password
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}
        </AdminContent>
      </AdminMain>
    </AdminShell>
  );
}