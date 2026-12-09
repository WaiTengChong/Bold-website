#!/usr/bin/env bash
# AC-7: guest booking lands in UAT DB (bold) only, not in prod simulation DB (bold_prod).
set -euo pipefail
SG_API="${SG_API:-http://localhost:3001/api/v1}"
SG_UAT_PG="${SG_UAT_PG:-postgres://bold:bold@localhost:5434/social_games}"
SG_PROD_PG="${SG_PROD_PG:-postgres://bold:bold@localhost:5435/social_games_prod}"

echo "== Health (Social Games UAT API) =="
curl -sS "$SG_API/health" | tee /tmp/ac7-health.json
echo

BOOKING_ID="sg-ac7-$(date +%s)"
SESSION_ID="${SESSION_ID:-2026-12-06-10}"

echo "== Guest booking POST =="
curl -sS -X POST "$SG_API/social-games/bookings" \
  -H 'Content-Type: application/json' \
  -d "{\"sessionId\":\"$SESSION_ID\",\"guestName\":\"AC7 Guest\",\"dialCode\":\"853\",\"phone\":\"6600$(date +%S)\",\"partySize\":2}" \
  | tee /tmp/ac7-booking.json
echo

echo "== UAT SG DB recent bookings =="
psql "$SG_UAT_PG" -t -c "SELECT id, guest_name, dial_code, phone FROM sg_bookings ORDER BY created_at DESC LIMIT 3;"

echo "== Prod SG simulation DB (should be empty) =="
psql "$SG_PROD_PG" -t -c "SELECT COUNT(*) FROM sg_bookings;" 2>/dev/null || echo "(postgres-sg-prod not running — start with docker compose up postgres-sg-prod)"