#!/usr/bin/env bash
# AC-7: guest booking lands in UAT DB (bold) only, not in prod simulation DB (bold_prod).
set -euo pipefail
API="${API:-http://localhost:3000/api/v1}"
UAT_PG="${UAT_PG:-postgres://bold:bold@localhost:5432/bold}"
PROD_PG="${PROD_PG:-postgres://bold:bold@localhost:5433/bold_prod}"

echo "== Health (UAT API) =="
curl -sS "$API/health" | tee /tmp/ac7-health.json
echo

BOOKING_ID="sg-ac7-$(date +%s)"
SESSION_ID="${SESSION_ID:-2026-12-06-10}"

echo "== Guest booking POST =="
curl -sS -X POST "$API/social-games/bookings" \
  -H 'Content-Type: application/json' \
  -d "{\"sessionId\":\"$SESSION_ID\",\"guestName\":\"AC7 Guest\",\"dialCode\":\"853\",\"phone\":\"6600$(date +%S)\",\"partySize\":2}" \
  | tee /tmp/ac7-booking.json
echo

echo "== UAT DB row count for guest phone prefix =="
psql "$UAT_PG" -t -c "SELECT id, guest_name, dial_code, phone FROM sg_bookings ORDER BY created_at DESC LIMIT 3;"

echo "== Prod simulation DB (should be empty) =="
psql "$PROD_PG" -t -c "SELECT COUNT(*) FROM sg_bookings;" 2>/dev/null || echo "(postgres-prod not running — start with docker compose up postgres-prod)"