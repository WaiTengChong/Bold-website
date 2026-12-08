import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { AuditService } from "../audit/audit.service";
import { shanghaiTodayIso } from "../common/shanghai-date";
import { CourtsService } from "../courts/courts.service";
import { DbService } from "../db/db.service";
import { SettingsService } from "../settings/settings.service";
import type { JwtPayload } from "../auth/jwt.strategy";

const SLOT_HOURS = Array.from({ length: 17 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`);
const BOOKING_STATUSES = ["pending_payment", "paid", "cancelled", "no_show", "checked_in"] as const;
export type BoldBookingStatus = (typeof BOOKING_STATUSES)[number];

export type BookingRow = {
  id: string;
  member_id: string | null;
  guest_name: string;
  dial_code: string | null;
  phone: string | null;
  party_size: number;
  court_id: number;
  booking_date: Date;
  booking_time: string;
  booking_status: string;
  payment_status: string;
  created_at: Date;
};

@Injectable()
export class BookingsService {
  constructor(
    private readonly db: DbService,
    private readonly courts: CourtsService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  timeSlots() {
    return SLOT_HOURS;
  }

  private activeStatusSql = `booking_status NOT IN ('cancelled')`;

  async availability(date: string, time: string) {
    const maintenance = await this.courts.maintenanceSet();
    const closedSlots = await this.closedCourtSlots(date, time);
    const { rows } = await this.db.query<{ court_id: number }>(
      `SELECT court_id FROM bookings
       WHERE booking_date = $1::date AND booking_time = $2 AND ${this.activeStatusSql}`,
      [date, time],
    );
    const taken = new Set(rows.map((r) => r.court_id));
    return [1, 2, 3, 4, 5, 6, 7, 8].map((id) => ({
      courtId: id,
      available: !maintenance.has(id) && !taken.has(id) && !closedSlots.has(id),
      inMaintenance: maintenance.has(id),
      closed: closedSlots.has(id),
    }));
  }

  private async closedCourtSlots(date: string, time: string) {
    const { rows } = await this.db.query<{ court_id: number }>(
      `SELECT court_id FROM bold_slots WHERE booking_date = $1::date AND booking_time = $2 AND closed = true`,
      [date, time],
    );
    return new Set(rows.map((r) => r.court_id));
  }

  async create(
    user: JwtPayload | null,
    body: { date: string; time: string; courtId: number; guestName?: string },
  ) {
    const { guestBookingEnabled } = await this.settings.get();
    if (user?.aud === "staff") {
      throw new ForbiddenException("Staff accounts cannot create bookings.");
    }
    if (!user && !guestBookingEnabled) {
      throw new ForbiddenException("Guest booking is disabled.");
    }
    const guestName = (body.guestName ?? "").trim();
    if (!user && !guestName) {
      throw new BadRequestException("guestName is required for guest bookings.");
    }
    if (!SLOT_HOURS.includes(body.time)) {
      throw new BadRequestException("Invalid time slot.");
    }
    const maintenance = await this.courts.maintenanceSet();
    if (maintenance.has(body.courtId)) {
      throw new BadRequestException("Court is in maintenance.");
    }
    const closed = await this.closedCourtSlots(body.date, body.time);
    if (closed.has(body.courtId)) {
      throw new BadRequestException("This slot is closed.");
    }

    const id = `bp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const label =
      guestName ||
      (user ? `+${user.dialCode} ${user.phone}` : "Guest");

    try {
      const { rows } = await this.db.query<BookingRow>(
        `INSERT INTO bookings (
          id, member_id, guest_name, court_id, booking_date, booking_time,
          booking_status, payment_status
        ) VALUES ($1, $2, $3, $4, $5::date, $6, 'pending_payment', 'awaiting_payment')
         RETURNING *`,
        [id, user?.aud === "member" ? user.sub : null, label, body.courtId, body.date, body.time],
      );
      return this.toPublic(rows[0]);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "23505") {
        throw new ConflictException("This court and time slot is already booked.");
      }
      throw err;
    }
  }

  async adminCreate(
    actor: { id: string; label: string },
    body: {
      date: string;
      time: string;
      courtId: number;
      guestName: string;
      dialCode?: string;
      phone?: string;
      partySize?: number;
      bookingStatus?: BoldBookingStatus;
    },
  ) {
    const guestName = body.guestName.trim();
    if (!guestName) throw new BadRequestException("guestName required");
    const maintenance = await this.courts.maintenanceSet();
    if (maintenance.has(body.courtId)) throw new BadRequestException("Court is in maintenance");
    const closed = await this.closedCourtSlots(body.date, body.time);
    if (closed.has(body.courtId)) throw new BadRequestException("Slot is closed");

    const id = `bp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const status = body.bookingStatus ?? "pending_payment";
    try {
      const { rows } = await this.db.query<BookingRow>(
        `INSERT INTO bookings (
          id, member_id, guest_name, dial_code, phone, party_size, court_id, booking_date, booking_time,
          booking_status, payment_status
        ) VALUES ($1, NULL, $2, $3, $4, $5, $6, $7::date, $8, $9,
          CASE WHEN $9 = 'paid' THEN 'paid' ELSE 'awaiting_payment' END)
         RETURNING *`,
        [
          id,
          guestName,
          body.dialCode?.trim() || null,
          body.phone?.trim() || null,
          body.partySize ?? 1,
          body.courtId,
          body.date,
          body.time,
          status,
        ],
      );
      await this.audit.log({
        system: "bold",
        actorId: actor.id,
        actorLabel: actor.label,
        action: "create_booking",
        entityType: "booking",
        entityId: id,
      });
      return this.toPublic(rows[0]);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "23505") {
        throw new ConflictException("This court and time slot is already booked.");
      }
      throw err;
    }
  }

  async adminUpdate(
    actor: { id: string; label: string },
    bookingId: string,
    patch: {
      date?: string;
      time?: string;
      courtId?: number;
      guestName?: string;
      dialCode?: string;
      phone?: string;
      partySize?: number;
      bookingStatus?: BoldBookingStatus;
    },
  ) {
    const { rows } = await this.db.query<BookingRow>(`SELECT * FROM bookings WHERE id = $1`, [bookingId]);
    if (rows.length === 0) throw new NotFoundException();
    const cur = rows[0];
    const date = patch.date ?? this.dateIso(cur.booking_date);
    const time = patch.time ?? cur.booking_time;
    const courtId = patch.courtId ?? cur.court_id;
    const guestName = (patch.guestName ?? cur.guest_name).trim();
    const bookingStatus = patch.bookingStatus ?? cur.booking_status;

    const maintenance = await this.courts.maintenanceSet();
    if (maintenance.has(courtId)) throw new BadRequestException("Court is in maintenance");

    try {
      const { rows: updated } = await this.db.query<BookingRow>(
        `UPDATE bookings SET
          guest_name = $2, dial_code = $3, phone = $4, party_size = $5,
          court_id = $6, booking_date = $7::date, booking_time = $8, booking_status = $9
         WHERE id = $1 RETURNING *`,
        [
          bookingId,
          guestName,
          patch.dialCode?.trim() ?? cur.dial_code,
          patch.phone?.trim() ?? cur.phone,
          patch.partySize ?? cur.party_size,
          courtId,
          date,
          time,
          bookingStatus,
        ],
      );
      await this.audit.log({
        system: "bold",
        actorId: actor.id,
        actorLabel: actor.label,
        action: "update_booking",
        entityType: "booking",
        entityId: bookingId,
        detail: patch,
      });
      return this.toPublic(updated[0]);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && (err as { code: string }).code === "23505") {
        throw new ConflictException("This court and time slot is already booked.");
      }
      throw err;
    }
  }

  async search(filters: { phone?: string; name?: string; date?: string; id?: string }) {
    const clauses: string[] = ["1=1"];
    const params: unknown[] = [];
    let i = 1;
    if (filters.id) {
      clauses.push(`id = $${i++}`);
      params.push(filters.id.trim());
    }
    if (filters.phone) {
      clauses.push(`(phone ILIKE $${i} OR CONCAT(dial_code, phone) ILIKE $${i} OR guest_name ILIKE $${i})`);
      params.push(`%${filters.phone.trim()}%`);
      i++;
    }
    if (filters.name) {
      clauses.push(`guest_name ILIKE $${i++}`);
      params.push(`%${filters.name.trim()}%`);
    }
    if (filters.date) {
      clauses.push(`booking_date = $${i++}::date`);
      params.push(filters.date);
    }
    const { rows } = await this.db.query<BookingRow>(
      `SELECT * FROM bookings WHERE ${clauses.join(" AND ")} ORDER BY booking_date DESC, booking_time DESC LIMIT 200`,
      params,
    );
    return rows.map((r) => this.toPublic(r));
  }

  async todayBookings() {
    return this.search({ date: shanghaiTodayIso() });
  }

  async dashboard() {
    const today = shanghaiTodayIso();
    const { rows } = await this.db.query<{
      today_count: string;
      upcoming: string;
      users: string;
    }>(
      `SELECT
        (SELECT COUNT(*)::text FROM bookings WHERE booking_date = $1::date AND booking_status NOT IN ('cancelled')) AS today_count,
        (SELECT COUNT(*)::text FROM bookings WHERE booking_date > $1::date AND booking_status NOT IN ('cancelled')) AS upcoming,
        (SELECT COUNT(*)::text FROM members) AS users`,
      [today],
    );
    const r = rows[0];
    return {
      todayBookings: Number(r?.today_count ?? 0),
      upcomingBookings: Number(r?.upcoming ?? 0),
      userCount: Number(r?.users ?? 0),
    };
  }

  async listBoldSlots() {
    const { rows } = await this.db.query(
      `SELECT id, booking_date, booking_time, court_id, closed FROM bold_slots ORDER BY booking_date, booking_time, court_id`,
    );
    return rows.map((r) => ({
      id: r.id,
      date: this.dateIso(r.booking_date),
      time: r.booking_time,
      courtId: r.court_id,
      closed: r.closed,
    }));
  }

  async upsertBoldSlot(
    actor: { id: string; label: string },
    body: { date: string; time: string; courtId: number; closed?: boolean },
  ) {
    await this.db.query(
      `INSERT INTO bold_slots (booking_date, booking_time, court_id, closed)
       VALUES ($1::date, $2, $3, $4)
       ON CONFLICT (booking_date, booking_time, court_id)
       DO UPDATE SET closed = EXCLUDED.closed`,
      [body.date, body.time, body.courtId, Boolean(body.closed)],
    );
    await this.audit.log({
      system: "bold",
      actorId: actor.id,
      actorLabel: actor.label,
      action: "upsert_slot",
      entityType: "bold_slot",
      detail: body,
    });
    return { ok: true };
  }

  async mine(userId: string) {
    const { rows } = await this.db.query<BookingRow>(
      `SELECT * FROM bookings WHERE member_id = $1 AND booking_status NOT IN ('cancelled')
       ORDER BY booking_date, booking_time`,
      [userId],
    );
    return rows.map((r) => this.toPublic(r));
  }

  async adminList() {
    const { rows } = await this.db.query<BookingRow>(
      `SELECT * FROM bookings WHERE booking_status NOT IN ('cancelled') ORDER BY created_at DESC`,
    );
    return rows.map((r) => this.toPublic(r));
  }

  async cancel(user: JwtPayload, bookingId: string) {
    const { rows } = await this.db.query<BookingRow>(`SELECT * FROM bookings WHERE id = $1`, [bookingId]);
    if (rows.length === 0) throw new NotFoundException("Booking not found");
    const row = rows[0];
    const canAdmin = user.aud === "staff" && user.role === "admin";
    const isOwner = user.aud === "member" && row.member_id === user.sub;
    if (!canAdmin && !isOwner) throw new ForbiddenException();
    if (row.booking_status === "cancelled") return this.toPublic(row);

    const { rows: updated } = await this.db.query<BookingRow>(
      `UPDATE bookings SET booking_status = 'cancelled' WHERE id = $1 RETURNING *`,
      [bookingId],
    );
    if (canAdmin) {
      await this.audit.log({
        system: "bold",
        actorId: user.sub,
        actorLabel: `+${user.dialCode} ${user.phone}`,
        action: "cancel_booking",
        entityType: "booking",
        entityId: bookingId,
      });
    }
    return this.toPublic(updated[0]);
  }

  async dayOccupancy(date: string) {
    const { rows } = await this.db.query<{ court_id: number; booking_time: string }>(
      `SELECT court_id, booking_time FROM bookings
       WHERE booking_date = $1::date AND ${this.activeStatusSql}`,
      [date],
    );
    return rows.map((r) => ({ courtId: r.court_id, time: r.booking_time }));
  }

  private dateIso(d: Date | string): string {
    if (d instanceof Date) return d.toISOString().slice(0, 10);
    return String(d).slice(0, 10);
  }

  private toPublic(row: BookingRow) {
    return {
      id: row.id,
      date: this.dateIso(row.booking_date),
      time: row.booking_time,
      courtId: row.court_id,
      guestLabel: row.guest_name,
      guestName: row.guest_name,
      dialCode: row.dial_code,
      phone: row.phone,
      partySize: row.party_size,
      bookingStatus: row.booking_status,
      status: row.booking_status,
      paymentStatus: row.payment_status,
      createdAt: row.created_at.toISOString(),
      memberId: row.member_id,
    };
  }
}