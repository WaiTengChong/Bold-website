import { type ReactNode, useEffect, useMemo, useState } from "react";
import { apiEnabled, staffApiFetch } from "@/lib/api-client";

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

const inputClass =
  "w-full border-b border-primary bg-transparent py-2 font-label-md text-label-md uppercase outline-none focus:border-primary-container";
const btnClass =
  "border border-primary px-6 py-2 font-bold tracking-wider text-primary uppercase text-label-md transition-all hover:bg-primary hover:text-on-primary disabled:opacity-50";
const btnGhost =
  "border border-outline-variant px-4 py-2 font-label-sm text-label-sm uppercase text-on-surface-variant hover:border-primary hover:text-primary";

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-stack-sm">
      <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-primary uppercase md:font-headline-lg md:text-headline-lg">
        {title}
      </h2>
      <div className="border border-outline-variant bg-surface-container-lowest p-stack-md">{children}</div>
    </section>
  );
}

function AdminDataTable({ head, rows }: { head: string[]; rows: ReactNode }) {
  return (
    <div className="overflow-hidden border border-outline-variant bg-surface-container-lowest">
      <div className="admin-table-scroll overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left">
          <thead className="bg-primary font-headline-sm text-headline-sm text-on-primary uppercase">
            <tr>
              {head.map((h) => (
                <th key={h} className="px-4 py-3 text-[13px] tracking-widest">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 font-body-md text-body-md">{rows}</tbody>
        </table>
      </div>
    </div>
  );
}

export function BoldBookingsOps({ onMsg }: { onMsg: (m: string | null) => void }) {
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

  useEffect(() => {
    if (!apiEnabled()) return;
    void staffApiFetch<Booking[]>("/bookings/admin/today").then(setBookings).catch(() => {});
  }, []);

  async function runSearch() {
    const q = new URLSearchParams();
    if (searchQ.phone) q.set("phone", searchQ.phone);
    if (searchQ.name) q.set("name", searchQ.name);
    if (searchQ.date) q.set("date", searchQ.date);
    if (searchQ.id) q.set("id", searchQ.id);
    setBookings(await staffApiFetch(`/bookings/admin/search?${q}`));
  }

  if (!apiEnabled()) {
    return <p className="font-body-md text-on-surface-variant">API not configured.</p>;
  }

  return (
    <div className="space-y-stack-md">
      <Panel title="Search bookings">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["Phone", "phone"],
              ["Name", "name"],
              ["Date", "date"],
              ["Booking ID", "id"],
            ] as const
          ).map(([label, key]) => (
            <label key={key} className="block">
              <span className="font-label-sm text-label-sm uppercase text-outline">{label}</span>
              <input
                className={inputClass}
                type={key === "date" ? "date" : "text"}
                value={searchQ[key]}
                onChange={(e) => setSearchQ((s) => ({ ...s, [key]: e.target.value }))}
              />
            </label>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" className={btnClass} onClick={() => void runSearch()}>
            Search
          </button>
          <button
            type="button"
            className={btnGhost}
            onClick={() => {
              setSearchQ({ phone: "", name: "", date: "", id: "" });
              void staffApiFetch<Booking[]>("/bookings/admin/today").then(setBookings);
            }}
          >
            Today (Asia/Shanghai)
          </button>
        </div>
      </Panel>

      <Panel title="Create booking">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Date</span>
            <input
              className={inputClass}
              type="date"
              value={createForm.date}
              onChange={(e) => setCreateForm((f) => ({ ...f, date: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Time</span>
            <input
              className={inputClass}
              value={createForm.time}
              onChange={(e) => setCreateForm((f) => ({ ...f, time: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Guest</span>
            <input
              className={inputClass}
              value={createForm.guestName}
              onChange={(e) => setCreateForm((f) => ({ ...f, guestName: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Dial code</span>
            <input
              className={inputClass}
              value={createForm.dialCode}
              onChange={(e) => setCreateForm((f) => ({ ...f, dialCode: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Phone</span>
            <input
              className={inputClass}
              value={createForm.phone}
              onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </label>
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Court</span>
            <input
              className={inputClass}
              type="number"
              min={1}
              max={8}
              value={createForm.courtId}
              onChange={(e) => setCreateForm((f) => ({ ...f, courtId: Number(e.target.value) }))}
            />
          </label>
          <label className="block">
            <span className="font-label-sm text-label-sm uppercase text-outline">Status</span>
            <select
              className={`${inputClass} normal-case`}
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
          </label>
        </div>
        <button
          type="button"
          className={`${btnClass} mt-4`}
          onClick={async () => {
            try {
              await staffApiFetch("/bookings/admin", { method: "POST", body: JSON.stringify(createForm) });
              onMsg("Booking created");
              void runSearch();
            } catch (e) {
              onMsg(e instanceof Error ? e.message : "Failed");
            }
          }}
        >
          Create
        </button>
      </Panel>

      <section className="space-y-stack-sm">
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-primary uppercase md:font-headline-lg md:text-headline-lg">
          Results
        </h2>
        <AdminDataTable
          head={["ID", "Date", "Time", "Court", "Guest", "Status", ""]}
          rows={bookings.map((b) => (
            <tr key={b.id} className="hover:bg-surface-container-low">
              <td className="px-4 py-4 font-mono text-sm">{b.id}</td>
              <td className="px-4 py-4">{b.date}</td>
              <td className="px-4 py-4 font-mono">{b.time}</td>
              <td className="px-4 py-4">{b.courtId}</td>
              <td className="px-4 py-4 font-medium text-primary">
                {b.guestName}
                {b.phone ? ` (+${b.dialCode} ${b.phone})` : ""}
              </td>
              <td className="px-4 py-4 text-on-surface-variant uppercase text-[11px] tracking-wide">{b.bookingStatus}</td>
              <td className="px-4 py-4">
                <button type="button" className={btnGhost} onClick={() => setEditId(editId === b.id ? null : b.id)}>
                  Edit
                </button>
              </td>
            </tr>
          ))}
        />
        {editId ? (
          <div className="border border-outline-variant bg-surface-container-low p-4">
            <p className="mb-2 font-label-sm text-label-sm text-outline uppercase">Editing {editId}</p>
            <select
              className={`${inputClass} max-w-xs normal-case`}
              onChange={async (e) => {
                try {
                  await staffApiFetch(`/bookings/admin/${editId}`, {
                    method: "PATCH",
                    body: JSON.stringify({ bookingStatus: e.target.value }),
                  });
                  void runSearch();
                } catch (err) {
                  onMsg(err instanceof Error ? err.message : "Update failed");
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
      </section>
    </div>
  );
}

export function BoldSlotsOps({ onMsg }: { onMsg: (m: string | null) => void }) {
  const [slots, setSlots] = useState<{ date: string; time: string; courtId: number; closed: boolean }[]>([]);
  const [slotForm, setSlotForm] = useState({ date: "", time: "18:00", courtId: 1, closed: true });

  useEffect(() => {
    if (!apiEnabled()) return;
    void staffApiFetch<typeof slots>("/bookings/admin/slots").then(setSlots).catch(() => {});
  }, []);

  if (!apiEnabled()) return <p className="font-body-md text-on-surface-variant">API not configured.</p>;

  return (
    <Panel title="Court slots">
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block">
          <span className="font-label-sm text-label-sm uppercase text-outline">Date</span>
          <input
            className={inputClass}
            type="date"
            value={slotForm.date}
            onChange={(e) => setSlotForm((s) => ({ ...s, date: e.target.value }))}
          />
        </label>
        <label className="block">
          <span className="font-label-sm text-label-sm uppercase text-outline">Time</span>
          <input className={inputClass} value={slotForm.time} onChange={(e) => setSlotForm((s) => ({ ...s, time: e.target.value }))} />
        </label>
        <label className="block">
          <span className="font-label-sm text-label-sm uppercase text-outline">Court</span>
          <input
            className={inputClass}
            type="number"
            value={slotForm.courtId}
            onChange={(e) => setSlotForm((s) => ({ ...s, courtId: Number(e.target.value) }))}
          />
        </label>
        <div className="flex items-end">
          <button
            type="button"
            className={btnClass}
            onClick={async () => {
              try {
                await staffApiFetch("/bookings/admin/slots", { method: "POST", body: JSON.stringify(slotForm) });
                setSlots(await staffApiFetch("/bookings/admin/slots"));
                onMsg("Slot saved");
              } catch (e) {
                onMsg(e instanceof Error ? e.message : "Failed");
              }
            }}
          >
            Save slot
          </button>
        </div>
      </div>
      <div className="mt-stack-md">
        <AdminDataTable
          head={["Date", "Time", "Court", "Closed"]}
          rows={slots.map((s, i) => (
            <tr key={i} className="hover:bg-surface-container-low">
              <td className="px-4 py-4">{s.date}</td>
              <td className="px-4 py-4 font-mono">{s.time}</td>
              <td className="px-4 py-4">{s.courtId}</td>
              <td className="px-4 py-4">{s.closed ? "Yes" : "No"}</td>
            </tr>
          ))}
        />
      </div>
    </Panel>
  );
}

export function BoldMembersOps() {
  const [members, setMembers] = useState<
    { id: string; surname: string; givenName: string; dialCode: string; phone: string }[]
  >([]);
  const [memberQ, setMemberQ] = useState("");
  const [loadErr, setLoadErr] = useState<string | null>(null);

  useEffect(() => {
    if (!apiEnabled()) return;
    void staffApiFetch<typeof members>("/admin/members")
      .then((rows) => {
        setMembers(rows);
        setLoadErr(null);
      })
      .catch((e) => setLoadErr(e instanceof Error ? e.message : "Load failed"));
  }, []);

  const filtered = useMemo(() => {
    const q = memberQ.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.phone.includes(q) ||
        m.dialCode.includes(q) ||
        `${m.surname}${m.givenName}`.toLowerCase().includes(q.replace(/\s/g, "")) ||
        `${m.surname} ${m.givenName}`.toLowerCase().includes(q),
    );
  }, [members, memberQ]);

  if (!apiEnabled()) {
    return <p className="font-body-md text-on-surface-variant">API not configured.</p>;
  }

  return (
    <section className="space-y-stack-sm">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-primary uppercase md:font-headline-lg md:text-headline-lg">
          Member users (BOLD)
        </h2>
        <div className="relative min-w-0 flex-1 sm:max-w-xs md:flex-none">
          <input
            className="w-full border-b border-primary bg-transparent py-2 pr-4 pl-8 font-label-md text-label-md outline-none focus:border-primary-container"
            placeholder="Search phone or name"
            type="search"
            value={memberQ}
            onChange={(e) => setMemberQ(e.target.value)}
          />
          <span className="material-symbols-outlined absolute top-2 left-0 text-primary">search</span>
        </div>
      </div>
      {loadErr ? <p className="font-body-sm text-error">{loadErr}</p> : null}
      <AdminDataTable
        head={["Name", "Phone"]}
        rows={
          filtered.length === 0 ? (
            <tr>
              <td colSpan={2} className="px-4 py-8 text-center font-body-md text-on-surface-variant">
                {members.length === 0 ? "No members loaded." : "No matches."}
              </td>
            </tr>
          ) : (
            filtered.map((m) => (
              <tr key={m.id} className="hover:bg-surface-container-low">
                <td className="px-4 py-4 font-medium text-primary">
                  {[m.surname, m.givenName].filter(Boolean).join(" ") || "—"}
                </td>
                <td className="px-4 py-4 font-mono text-sm">
                  +{m.dialCode} {m.phone}
                </td>
              </tr>
            ))
          )
        }
      />
    </section>
  );
}

export function BoldAuditOps() {
  const [audit, setAudit] = useState<{ actorLabel: string; action: string; entityType: string; createdAt: string }[]>(
    [],
  );

  useEffect(() => {
    if (!apiEnabled()) return;
    void staffApiFetch<typeof audit>("/bookings/admin/audit").then(setAudit).catch(() => {});
  }, []);

  if (!apiEnabled()) return <p className="font-body-md text-on-surface-variant">API not configured.</p>;

  return (
    <section className="space-y-stack-sm">
      <h2 className="font-headline-lg-mobile text-headline-lg-mobile text-primary uppercase md:font-headline-lg md:text-headline-lg">
        Change log
      </h2>
      <AdminDataTable
        head={["When", "Who", "Action", "Entity"]}
        rows={audit.map((a) => (
          <tr key={a.createdAt + a.action} className="hover:bg-surface-container-low">
            <td className="px-4 py-4">{new Date(a.createdAt).toLocaleString()}</td>
            <td className="px-4 py-4">{a.actorLabel}</td>
            <td className="px-4 py-4">{a.action}</td>
            <td className="px-4 py-4">{a.entityType}</td>
          </tr>
        ))}
      />
    </section>
  );
}