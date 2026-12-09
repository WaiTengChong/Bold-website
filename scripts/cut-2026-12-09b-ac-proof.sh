#!/usr/bin/env bash
# Cut 2026-12-09b acceptance helpers (AC-1–AC-4). Requires compose UAT + prod simulation DBs.
set -euo pipefail
SHA="${COMMIT_SHA:-$(git -C "$(dirname "$0")/.." rev-parse HEAD)}"
BOLD_API="${BOLD_API:-http://localhost:3000/api/v1}"
SG_API="${SG_API:-http://localhost:3001/api/v1}"
BOLD_UAT_PG="${BOLD_UAT_PG:-postgres://bold:bold@localhost:5432/bold}"
SG_UAT_PG="${SG_UAT_PG:-postgres://bold:bold@localhost:5434/social_games}"
SG_PROD_PG="${SG_PROD_PG:-postgres://bold:bold@localhost:5435/social_games_prod}"

echo "== AC-1: Both backends health (expect commitSha=$SHA) =="
curl -sS "$BOLD_API/health" | tee /tmp/ac1-bold-health.json
echo
curl -sS "$SG_API/health" | tee /tmp/ac1-sg-health.json
echo

BOOKING_ID="sg-ac2-$(date +%s)"
SESSION_ID="${SESSION_ID:-2026-12-06-10}"

echo "== AC-2: Social Games write via SG API =="
curl -sS -X POST "$SG_API/social-games/bookings" \
  -H 'Content-Type: application/json' \
  -d "{\"sessionId\":\"$SESSION_ID\",\"guestName\":\"AC2 Guest\",\"dialCode\":\"853\",\"phone\":\"7700$(date +%S)\",\"partySize\":2}" \
  | tee /tmp/ac2-booking.json
echo

echo "== AC-2: BOLD DB must not have sg_bookings table =="
psql "$BOLD_UAT_PG" -t -c "\\dt sg_*" 2>/dev/null || true
psql "$BOLD_UAT_PG" -t -c "SELECT to_regclass('public.sg_bookings');" | tee /tmp/ac2-bold-no-sg.txt

echo "== AC-4: Prod SG simulation DB row count (should stay 0 for new UAT write) =="
psql "$SG_PROD_PG" -t -c "SELECT COUNT(*) FROM sg_bookings;" 2>/dev/null | tee /tmp/ac4-sg-prod-count.txt \
  || echo "(postgres-sg-prod not running)"

echo "== AC-5: No prod deploy — repo HEAD ==" 
echo "$SHA" | tee /tmp/ac5-sha.txt