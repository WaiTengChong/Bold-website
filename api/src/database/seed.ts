import "dotenv/config";
import { getPool, closePool } from "./pool";
import { defaultSiteContentPayload, defaultFacilityPayload, catalogRows } from "./seed-data";

const ADMIN_HASH = "$2b$10$vVoEShkFoDeZj4sxVAYTyOPqYjm63BpAk4TGBZ81/bv/OyRyU2qPy";

function offsetDate(days: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

async function main() {
  const pool = getPool();

  for (let id = 1; id <= 8; id++) {
    await pool.query(
      `INSERT INTO courts (id, in_maintenance) VALUES ($1, $2)
       ON CONFLICT (id) DO UPDATE SET in_maintenance = EXCLUDED.in_maintenance`,
      [id, id === 3],
    );
  }

  await pool.query(
    `INSERT INTO staff (dial_code, phone, password_hash, surname, given_name, email, role)
     VALUES ($1, $2, $3, '系統', '管理員', 'admin@bold.example', 'admin')
     ON CONFLICT (dial_code, phone) DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       role = 'admin',
       surname = EXCLUDED.surname,
       given_name = EXCLUDED.given_name,
       email = EXCLUDED.email`,
    ["852", "88888888", ADMIN_HASH],
  );

  const seedBookings = [
    { id: "demo-bp-1", date: offsetDate(2), time: "18:00", courtId: 5, guest: "Guest" },
    { id: "demo-bp-2", date: offsetDate(5), time: "10:00", courtId: 1, guest: "Guest" },
  ];
  for (const b of seedBookings) {
    await pool.query(
      `INSERT INTO bookings (id, member_id, guest_name, court_id, booking_date, booking_time, booking_status, payment_status)
       VALUES ($1, NULL, $2, $3, $4::date, $5, 'pending_payment', 'awaiting_payment')
       ON CONFLICT (id) DO NOTHING`,
      [b.id, b.guest, b.courtId, b.date, b.time],
    );
  }

  await pool.query(
    `INSERT INTO site_content (id, payload) VALUES (1, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
    [JSON.stringify(defaultSiteContentPayload)],
  );

  await pool.query(
    `INSERT INTO facility_content (id, payload) VALUES (1, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload`,
    [JSON.stringify(defaultFacilityPayload)],
  );

  for (const row of catalogRows) {
    await pool.query(
      `INSERT INTO content_catalog (id, kind, payload) VALUES ($1, $2, $3::jsonb)
       ON CONFLICT (id) DO UPDATE SET kind = EXCLUDED.kind, payload = EXCLUDED.payload`,
      [row.id, row.kind, JSON.stringify(row.payload)],
    );
  }

  const SG_ADMIN_HASH = ADMIN_HASH;
  await pool.query(
    `INSERT INTO sg_admins (username, password_hash, display_name)
     VALUES ($1, $2, 'Social Games Admin')
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    ["sgadmin", SG_ADMIN_HASH],
  );

  const sgDefaultContent = {
    venueName: "Social Games Lounge",
    locationText: "Lisboeta Macau — demo venue copy for UAT",
    gallery: [],
  };
  await pool.query(
    `UPDATE sg_content SET draft_payload = $1::jsonb, published_payload = $1::jsonb WHERE id = 1`,
    [JSON.stringify(sgDefaultContent)],
  );

  const sgDemoSessions = [
    { id: "2026-12-06-10", date: "2026-12-06", time: "10:00" },
    { id: "2026-12-06-14", date: "2026-12-06", time: "14:00" },
    { id: "2026-12-07-11", date: "2026-12-07", time: "11:00" },
    { id: "2026-12-07-16", date: "2026-12-07", time: "16:00" },
    { id: "2026-12-13-10", date: "2026-12-13", time: "10:00" },
    { id: "2026-12-14-15", date: "2026-12-14", time: "15:00" },
  ];
  for (const s of sgDemoSessions) {
    await pool.query(
      `INSERT INTO sg_sessions (id, session_date, session_time, capacity)
       VALUES ($1, $2::date, $3, 8)
       ON CONFLICT (id) DO NOTHING`,
      [s.id, s.date, s.time],
    );
  }

  console.log("Seed complete (BOLD admin +852 88888888; SG admin user sgadmin — passwords in api/README.md)");
  await closePool();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});