-- Cut 2026-12-08b: split admin backends, social games persistence, draft/publish, audit

-- BOLD booking lifecycle (map legacy active/cancelled on read; new rows use booking_status)
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS dial_code TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS party_size INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS booking_status TEXT;

UPDATE bookings
SET booking_status = CASE
  WHEN status = 'cancelled' THEN 'cancelled'
  WHEN payment_status IN ('paid', 'complete') THEN 'paid'
  ELSE 'pending_payment'
END
WHERE booking_status IS NULL;

ALTER TABLE bookings ALTER COLUMN booking_status SET DEFAULT 'pending_payment';
ALTER TABLE bookings ALTER COLUMN booking_status SET NOT NULL;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_active_slot;

DROP INDEX IF EXISTS bookings_active_slot;

CREATE UNIQUE INDEX IF NOT EXISTS bookings_non_cancelled_slot
  ON bookings (court_id, booking_date, booking_time)
  WHERE booking_status NOT IN ('cancelled');

ALTER TABLE bookings
  ADD CONSTRAINT bookings_booking_status_check CHECK (
    booking_status IN ('pending_payment', 'paid', 'cancelled', 'no_show', 'checked_in')
  );

ALTER TABLE bookings DROP COLUMN IF EXISTS status;

-- Admin-defined BOLD slots (close / open dates & times per court)
CREATE TABLE IF NOT EXISTS bold_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_date DATE NOT NULL,
  booking_time TEXT NOT NULL,
  court_id INT NOT NULL REFERENCES courts (id),
  closed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_date, booking_time, court_id)
);

-- Site CMS draft vs published
ALTER TABLE site_content
  ADD COLUMN IF NOT EXISTS draft_payload JSONB,
  ADD COLUMN IF NOT EXISTS published_payload JSONB;

UPDATE site_content
SET published_payload = COALESCE(published_payload, payload),
    draft_payload = COALESCE(draft_payload, payload)
WHERE id = 1;

ALTER TABLE facility_content
  ADD COLUMN IF NOT EXISTS draft_payload JSONB,
  ADD COLUMN IF NOT EXISTS published_payload JSONB;

UPDATE facility_content
SET published_payload = COALESCE(published_payload, payload),
    draft_payload = COALESCE(draft_payload, payload)
WHERE id = 1;

-- Social Games admins (separate login from BOLD /console)
CREATE TABLE IF NOT EXISTS sg_admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sg_guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dial_code TEXT NOT NULL,
  phone TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (dial_code, phone)
);

CREATE TABLE IF NOT EXISTS sg_sessions (
  id TEXT PRIMARY KEY,
  session_date DATE NOT NULL,
  session_time TEXT NOT NULL,
  capacity INT NOT NULL DEFAULT 8 CHECK (capacity > 0),
  closed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_date, session_time)
);

CREATE TABLE IF NOT EXISTS sg_bookings (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sg_sessions (id) ON DELETE RESTRICT,
  guest_id UUID REFERENCES sg_guests (id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL,
  dial_code TEXT NOT NULL,
  phone TEXT NOT NULL,
  party_size INT NOT NULL CHECK (party_size > 0),
  booking_status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    booking_status IN ('pending_payment', 'paid', 'cancelled', 'no_show', 'checked_in')
  ),
  payment_status TEXT NOT NULL DEFAULT 'awaiting_payment',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS sg_bookings_active_session_guest
  ON sg_bookings (session_id, dial_code, phone)
  WHERE booking_status NOT IN ('cancelled');

CREATE TABLE IF NOT EXISTS sg_content (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  draft_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  published_payload JSONB NOT NULL DEFAULT '{}'::jsonb
);

INSERT INTO sg_content (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS audit_log (
  id BIGSERIAL PRIMARY KEY,
  system TEXT NOT NULL CHECK (system IN ('bold', 'social_games')),
  actor_id TEXT NOT NULL,
  actor_label TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);