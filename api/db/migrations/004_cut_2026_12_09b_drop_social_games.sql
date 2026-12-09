-- Cut 2026-12-09b: Social Games moved to separate database

DELETE FROM audit_log WHERE system = 'social_games';

DROP TABLE IF EXISTS sg_bookings CASCADE;
DROP TABLE IF EXISTS sg_sessions CASCADE;
DROP TABLE IF EXISTS sg_guests CASCADE;
DROP TABLE IF EXISTS sg_admins CASCADE;
DROP TABLE IF EXISTS sg_content CASCADE;