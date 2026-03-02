#!/usr/bin/env bash
#
# CoachConnect E2E Smoke Tests
# Run after build/deploy to verify core functionality.
#
# Usage: ./tests/e2e-smoke.sh [BASE_URL]
#   BASE_URL defaults to http://localhost:47391
#
set -euo pipefail

BASE_URL="${1:-http://localhost:47391}"
API_URL="${BASE_URL}/api/v1"
PASS=0
FAIL=0
TOTAL=0
FAILURES=""
TIMESTAMP=$(date +%s)

# Unique emails per run to avoid conflicts
COACH_EMAIL="e2e-coach-${TIMESTAMP}@test.com"
PARENT_EMAIL="e2e-parent-${TIMESTAMP}@test.com"
PASSWORD="testpass123"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

assert_eq() {
  local name="$1" expected="$2" actual="$3"
  TOTAL=$((TOTAL + 1))
  if [ "$expected" = "$actual" ]; then
    PASS=$((PASS + 1))
    printf "  ${GREEN}PASS${NC} %s\n" "$name"
  else
    FAIL=$((FAIL + 1))
    FAILURES="${FAILURES}\n  - ${name}: expected '${expected}', got '${actual}'"
    printf "  ${RED}FAIL${NC} %s (expected '%s', got '%s')\n" "$name" "$expected" "$actual"
  fi
}

assert_contains() {
  local name="$1" needle="$2" haystack="$3"
  TOTAL=$((TOTAL + 1))
  if echo "$haystack" | grep -q "$needle"; then
    PASS=$((PASS + 1))
    printf "  ${GREEN}PASS${NC} %s\n" "$name"
  else
    FAIL=$((FAIL + 1))
    FAILURES="${FAILURES}\n  - ${name}: expected to contain '${needle}'"
    printf "  ${RED}FAIL${NC} %s (missing '%s')\n" "$name" "$needle"
  fi
}

assert_not_empty() {
  local name="$1" value="$2"
  TOTAL=$((TOTAL + 1))
  if [ -n "$value" ] && [ "$value" != "null" ]; then
    PASS=$((PASS + 1))
    printf "  ${GREEN}PASS${NC} %s\n" "$name"
  else
    FAIL=$((FAIL + 1))
    FAILURES="${FAILURES}\n  - ${name}: value was empty or null"
    printf "  ${RED}FAIL${NC} %s (empty/null)\n" "$name"
  fi
}

# Helper: extract JSON field
jq_field() {
  python3 -c "import sys,json; d=json.load(sys.stdin); print(d$1)" 2>/dev/null || echo ""
}

echo ""
printf "${YELLOW}========================================${NC}\n"
printf "${YELLOW}  CoachConnect E2E Smoke Tests${NC}\n"
printf "${YELLOW}  Target: %s${NC}\n" "$BASE_URL"
printf "${YELLOW}========================================${NC}\n"
echo ""

# ---------------------------------------------------------------
# 1. Health Check
# ---------------------------------------------------------------
printf "${YELLOW}[1/13] Health Check${NC}\n"
HEALTH=$(curl -s "${API_URL}/health" 2>/dev/null || echo '{}')
HEALTH_STATUS=$(echo "$HEALTH" | jq_field "['status']")
assert_eq "API health endpoint returns 200" "ok" "$HEALTH_STATUS"

# ---------------------------------------------------------------
# 2. Frontend Pages (HTTP status codes)
# ---------------------------------------------------------------
printf "\n${YELLOW}[2/13] Frontend Pages${NC}\n"
for page in "/" "/login" "/register" "/search" "/blog" "/about" "/faq" \
            "/contact" "/privacy" "/terms" "/cookies" "/trust-safety" \
            "/careers" "/coach/onboarding" "/admin" "/admin/blog"; do
  STATUS=$(curl -so /dev/null -w "%{http_code}" "${BASE_URL}${page}" 2>/dev/null || echo "000")
  assert_eq "GET ${page} returns 200" "200" "$STATUS"
done

# ---------------------------------------------------------------
# 3. Parent Registration
# ---------------------------------------------------------------
printf "\n${YELLOW}[3/13] Parent Registration${NC}\n"
REG_PARENT=$(curl -s "${API_URL}/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"first_name\":\"Test\",\"last_name\":\"Parent\",\"email\":\"${PARENT_EMAIL}\",\"password\":\"${PASSWORD}\",\"role\":\"parent\"}" 2>/dev/null || echo '{}')
REG_STATUS=$(echo "$REG_PARENT" | jq_field "['status']")
PARENT_TOKEN=$(echo "$REG_PARENT" | jq_field "['data']['tokens']['access_token']")
PARENT_ROLE=$(echo "$REG_PARENT" | jq_field "['data']['user']['role']")
assert_eq "Parent registration succeeds" "success" "$REG_STATUS"
assert_eq "Parent role is 'parent'" "parent" "$PARENT_ROLE"
assert_not_empty "Parent receives access token" "$PARENT_TOKEN"

# ---------------------------------------------------------------
# 4. Coach Registration
# ---------------------------------------------------------------
printf "\n${YELLOW}[4/13] Coach Registration${NC}\n"
REG_COACH=$(curl -s "${API_URL}/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"first_name\":\"Test\",\"last_name\":\"Coach\",\"email\":\"${COACH_EMAIL}\",\"password\":\"${PASSWORD}\",\"role\":\"coach\"}" 2>/dev/null || echo '{}')
REG_STATUS=$(echo "$REG_COACH" | jq_field "['status']")
COACH_TOKEN=$(echo "$REG_COACH" | jq_field "['data']['tokens']['access_token']")
COACH_ROLE=$(echo "$REG_COACH" | jq_field "['data']['user']['role']")
assert_eq "Coach registration succeeds" "success" "$REG_STATUS"
assert_eq "Coach role is 'coach'" "coach" "$COACH_ROLE"
assert_not_empty "Coach receives access token" "$COACH_TOKEN"

# ---------------------------------------------------------------
# 5. Login
# ---------------------------------------------------------------
printf "\n${YELLOW}[5/13] Login${NC}\n"
LOGIN_RESP=$(curl -s "${API_URL}/auth/login" \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"${COACH_EMAIL}\",\"password\":\"${PASSWORD}\"}" 2>/dev/null || echo '{}')
LOGIN_STATUS=$(echo "$LOGIN_RESP" | jq_field "['status']")
LOGIN_TOKEN=$(echo "$LOGIN_RESP" | jq_field "['data']['tokens']['access_token']")
assert_eq "Coach login succeeds" "success" "$LOGIN_STATUS"
assert_not_empty "Login returns fresh token" "$LOGIN_TOKEN"
# Use the fresh login token for subsequent requests
COACH_TOKEN="$LOGIN_TOKEN"

# Bad login attempt
BAD_LOGIN=$(curl -s "${API_URL}/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"nobody@test.com","password":"wrongpassword"}' 2>/dev/null || echo '{}')
BAD_STATUS=$(echo "$BAD_LOGIN" | python3 -c "import sys,json; r=json.load(sys.stdin); print(r.get('status',''))" 2>/dev/null || echo "")
assert_eq "Bad login is rejected" "error" "$BAD_STATUS"

# ---------------------------------------------------------------
# 6. Coach Onboarding
# ---------------------------------------------------------------
printf "\n${YELLOW}[6/13] Coach Onboarding${NC}\n"

# Create temp payload file
ONBOARD_FILE=$(mktemp)
cat > "$ONBOARD_FILE" <<'PAYLOAD'
{
  "displayName": "E2E Test Coach",
  "bio": "Automated test coach profile.",
  "experience": 5,
  "sports": [
    {
      "sportName": "Baseball",
      "specialties": ["Hitting"],
      "skillLevel": "all_levels",
      "ageGroups": ["9-10", "11-12"]
    }
  ],
  "sessionTypes": [
    {
      "name": "Test Session",
      "description": "A test session type",
      "duration": 60,
      "price": 50,
      "maxParticipants": 1
    }
  ],
  "availability": {
    "monday": [{"start": "17:00", "end": "20:00"}],
    "tuesday": [],
    "wednesday": [{"start": "17:00", "end": "20:00"}],
    "thursday": [],
    "friday": [],
    "saturday": [{"start": "09:00", "end": "12:00"}],
    "sunday": []
  },
  "location": {
    "address": "123 Test St",
    "city": "Evansville",
    "state": "IN",
    "zipCode": "47708",
    "serviceRadius": 25
  }
}
PAYLOAD

ONBOARD_RESP=$(curl -s "${API_URL}/coaches/onboarding" \
  -X POST \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer ${COACH_TOKEN}" \
  -d @"$ONBOARD_FILE" 2>/dev/null || echo '{}')
rm -f "$ONBOARD_FILE"

ONBOARD_STATUS=$(echo "$ONBOARD_RESP" | jq_field "['status']")
PROFILE_ID=$(echo "$ONBOARD_RESP" | jq_field "['data']['profile']['id']")
IS_ACTIVE=$(echo "$ONBOARD_RESP" | jq_field "['data']['profile']['is_active']")
assert_eq "Coach onboarding succeeds" "success" "$ONBOARD_STATUS"
assert_not_empty "Coach profile ID returned" "$PROFILE_ID"
assert_eq "New coach is_active=False (pending approval)" "False" "$IS_ACTIVE"

# ---------------------------------------------------------------
# 7. Coach Search (public)
# ---------------------------------------------------------------
printf "\n${YELLOW}[7/13] Coach Search${NC}\n"
SEARCH_RESP=$(curl -s "${API_URL}/coaches/search?sport=baseball&lat=37.97&lng=-87.57&radius=50" 2>/dev/null || echo '{}')
SEARCH_STATUS=$(echo "$SEARCH_RESP" | jq_field "['status']")
COACH_COUNT=$(echo "$SEARCH_RESP" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d.get('data',{}).get('coaches',[])))" 2>/dev/null || echo "0")
assert_eq "Coach search returns success" "success" "$SEARCH_STATUS"
TOTAL=$((TOTAL + 1))
if [ "$COACH_COUNT" -gt 0 ] 2>/dev/null; then
  PASS=$((PASS + 1))
  printf "  ${GREEN}PASS${NC} Search returns coaches (found %s)\n" "$COACH_COUNT"
else
  FAIL=$((FAIL + 1))
  FAILURES="${FAILURES}\n  - Coach search returned 0 coaches"
  printf "  ${RED}FAIL${NC} Search returned 0 coaches\n"
fi

# ---------------------------------------------------------------
# 8. Admin Login & Blog CMS
# ---------------------------------------------------------------
printf "\n${YELLOW}[8/13] Admin Login & Blog CMS${NC}\n"
ADMIN_LOGIN=$(curl -s "${API_URL}/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@coachconnect.com","password":"admin123"}' 2>/dev/null || echo '{}')
ADMIN_TOKEN=$(echo "$ADMIN_LOGIN" | jq_field "['data']['tokens']['access_token']")
ADMIN_ROLE=$(echo "$ADMIN_LOGIN" | jq_field "['data']['user']['role']")
assert_eq "Admin login succeeds with correct role" "admin" "$ADMIN_ROLE"
assert_not_empty "Admin receives token" "$ADMIN_TOKEN"

# Create blog post (unique title per run)
BLOG_FILE=$(mktemp)
cat > "$BLOG_FILE" <<BLOGPAYLOAD
{
  "title": "E2E Test Post ${TIMESTAMP}",
  "excerpt": "This is an automated test blog post.",
  "content": "Full content of the E2E test blog post. This verifies the blog CMS works."
}
BLOGPAYLOAD

CREATE_BLOG=$(curl -s "${API_URL}/blog/admin" \
  -X POST \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  -d @"$BLOG_FILE" 2>/dev/null || echo '{}')
rm -f "$BLOG_FILE"

BLOG_STATUS=$(echo "$CREATE_BLOG" | jq_field "['status']")
BLOG_ID=$(echo "$CREATE_BLOG" | jq_field "['data']['post']['id']")
BLOG_SLUG=$(echo "$CREATE_BLOG" | jq_field "['data']['post']['slug']")
assert_eq "Blog post created" "success" "$BLOG_STATUS"
assert_not_empty "Blog post has ID" "$BLOG_ID"
assert_not_empty "Blog post has slug" "$BLOG_SLUG"

# Publish blog post
if [ -n "$BLOG_ID" ] && [ "$BLOG_ID" != "null" ]; then
  PUBLISH_RESP=$(curl -s "${API_URL}/blog/admin/${BLOG_ID}/publish" \
    -X PATCH \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" 2>/dev/null || echo '{}')
  PUB_STATUS=$(echo "$PUBLISH_RESP" | jq_field "['data']['post']['status']")
  assert_eq "Blog post published" "published" "$PUB_STATUS"
fi

# ---------------------------------------------------------------
# 9. Public Blog
# ---------------------------------------------------------------
printf "\n${YELLOW}[9/13] Public Blog${NC}\n"
BLOG_LIST=$(curl -s "${API_URL}/blog" 2>/dev/null || echo '{}')
BLOG_LIST_STATUS=$(echo "$BLOG_LIST" | jq_field "['status']")
assert_eq "Public blog list returns success" "success" "$BLOG_LIST_STATUS"

if [ -n "$BLOG_SLUG" ] && [ "$BLOG_SLUG" != "null" ]; then
  BLOG_DETAIL=$(curl -s "${API_URL}/blog/${BLOG_SLUG}" 2>/dev/null || echo '{}')
  BLOG_DETAIL_STATUS=$(echo "$BLOG_DETAIL" | jq_field "['status']")
  BLOG_TITLE=$(echo "$BLOG_DETAIL" | jq_field "['data']['post']['title']")
  assert_eq "Blog post accessible by slug" "success" "$BLOG_DETAIL_STATUS"
  assert_eq "Blog post title matches" "E2E Test Post ${TIMESTAMP}" "$BLOG_TITLE"
fi

# ---------------------------------------------------------------
# 10. Auth Guards
# ---------------------------------------------------------------
printf "\n${YELLOW}[10/13] Auth Guards${NC}\n"

# Unauthenticated access to admin endpoint should fail
NOAUTH=$(curl -s "${API_URL}/blog/admin" 2>/dev/null || echo '{}')
NOAUTH_STATUS=$(echo "$NOAUTH" | jq_field "['status']")
assert_eq "Admin blog list requires auth" "error" "$NOAUTH_STATUS"

# Coach token can't access admin endpoints
COACH_ADMIN=$(curl -s "${API_URL}/blog/admin" \
  -H "Authorization: Bearer ${COACH_TOKEN}" 2>/dev/null || echo '{}')
COACH_ADMIN_STATUS=$(echo "$COACH_ADMIN" | jq_field "['status']")
assert_eq "Coach cannot access admin endpoints" "error" "$COACH_ADMIN_STATUS"

# Duplicate registration should fail
DUP_REG=$(curl -s "${API_URL}/auth/register" \
  -H 'Content-Type: application/json' \
  -d "{\"first_name\":\"Dup\",\"last_name\":\"User\",\"email\":\"${COACH_EMAIL}\",\"password\":\"${PASSWORD}\",\"role\":\"coach\"}" 2>/dev/null || echo '{}')
DUP_STATUS=$(echo "$DUP_REG" | jq_field "['status']")
assert_eq "Duplicate email registration rejected" "error" "$DUP_STATUS"

# ---------------------------------------------------------------
# 11. Scheduling & Availability API
# ---------------------------------------------------------------
printf "\n${YELLOW}[11/13] Scheduling & Availability API${NC}\n"

# Get coach's weekly availability
WEEKLY_RESP=$(curl -s "${API_URL}/availability/me/weekly" \
  -H "Authorization: Bearer ${COACH_TOKEN}" 2>/dev/null || echo '{}')
WEEKLY_STATUS=$(echo "$WEEKLY_RESP" | jq_field "['status']")
assert_eq "Get weekly availability succeeds" "success" "$WEEKLY_STATUS"

# Update weekly availability
WEEKLY_PUT=$(curl -s "${API_URL}/availability/me/weekly" \
  -X PUT \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer ${COACH_TOKEN}" \
  -d '{"monday":[{"start":"09:00","end":"17:00"}],"wednesday":[{"start":"09:00","end":"17:00"}],"friday":[{"start":"10:00","end":"15:00"}]}' 2>/dev/null || echo '{}')
WEEKLY_PUT_STATUS=$(echo "$WEEKLY_PUT" | jq_field "['status']")
assert_eq "Update weekly availability succeeds" "success" "$WEEKLY_PUT_STATUS"

# Get granular availability slots (public endpoint)
if [ -n "$PROFILE_ID" ] && [ "$PROFILE_ID" != "null" ]; then
  TODAY=$(date +%Y-%m-%d)
  NEXT_WEEK=$(date -v+7d +%Y-%m-%d 2>/dev/null || date -d "+7 days" +%Y-%m-%d 2>/dev/null || echo "2026-03-08")
  AVAIL_RESP=$(curl -s "${API_URL}/availability/${PROFILE_ID}?start=${TODAY}&end=${NEXT_WEEK}" 2>/dev/null || echo '{}')
  AVAIL_STATUS=$(echo "$AVAIL_RESP" | jq_field "['status']")
  assert_eq "Public availability endpoint returns success" "success" "$AVAIL_STATUS"
fi

# ---------------------------------------------------------------
# 12. Exception Dates
# ---------------------------------------------------------------
printf "\n${YELLOW}[12/13] Exception Dates${NC}\n"

# Add an exception date
TOMORROW=$(date -v+1d +%Y-%m-%d 2>/dev/null || date -d "+1 day" +%Y-%m-%d 2>/dev/null || echo "2026-03-02")
EXC_ADD=$(curl -s "${API_URL}/availability/me/exceptions" \
  -X POST \
  -H 'Content-Type: application/json' \
  -H "Authorization: Bearer ${COACH_TOKEN}" \
  -d "{\"date\":\"${TOMORROW}\",\"is_available\":false,\"reason\":\"E2E test day off\"}" 2>/dev/null || echo '{}')
EXC_ADD_STATUS=$(echo "$EXC_ADD" | jq_field "['status']")
EXC_ID=$(echo "$EXC_ADD" | jq_field "['data']['exception']['id']")
assert_eq "Add exception succeeds" "success" "$EXC_ADD_STATUS"
assert_not_empty "Exception ID returned" "$EXC_ID"

# List exceptions
EXC_LIST=$(curl -s "${API_URL}/availability/me/exceptions" \
  -H "Authorization: Bearer ${COACH_TOKEN}" 2>/dev/null || echo '{}')
EXC_LIST_STATUS=$(echo "$EXC_LIST" | jq_field "['status']")
assert_eq "List exceptions succeeds" "success" "$EXC_LIST_STATUS"

# Delete exception
if [ -n "$EXC_ID" ] && [ "$EXC_ID" != "null" ]; then
  EXC_DEL=$(curl -s "${API_URL}/availability/me/exceptions/${EXC_ID}" \
    -X DELETE \
    -H "Authorization: Bearer ${COACH_TOKEN}" 2>/dev/null || echo '{}')
  EXC_DEL_STATUS=$(echo "$EXC_DEL" | jq_field "['status']")
  assert_eq "Delete exception succeeds" "success" "$EXC_DEL_STATUS"
fi

# ---------------------------------------------------------------
# 13. Scheduling Frontend Pages
# ---------------------------------------------------------------
printf "\n${YELLOW}[13/13] Scheduling Frontend Pages${NC}\n"
for page in "/coach/calendar" "/coach/availability" "/bookings/new"; do
  STATUS=$(curl -so /dev/null -w "%{http_code}" "${BASE_URL}${page}" 2>/dev/null || echo "000")
  assert_eq "GET ${page} returns 200" "200" "$STATUS"
done

# ---------------------------------------------------------------
# Cleanup: Delete test blog post
# ---------------------------------------------------------------
if [ -n "$BLOG_ID" ] && [ "$BLOG_ID" != "null" ] && [ -n "$ADMIN_TOKEN" ]; then
  curl -s "${API_URL}/blog/admin/${BLOG_ID}" \
    -X DELETE \
    -H "Authorization: Bearer ${ADMIN_TOKEN}" >/dev/null 2>&1 || true
fi

# ---------------------------------------------------------------
# Results
# ---------------------------------------------------------------
echo ""
printf "${YELLOW}========================================${NC}\n"
printf "${YELLOW}  Results: ${PASS}/${TOTAL} passed"
if [ "$FAIL" -gt 0 ]; then
  printf ", ${RED}${FAIL} failed${NC}"
fi
printf "\n${YELLOW}========================================${NC}\n"

if [ "$FAIL" -gt 0 ]; then
  printf "\n${RED}Failures:${NC}"
  printf "$FAILURES\n"
  echo ""
  exit 1
else
  printf "\n${GREEN}All tests passed!${NC}\n\n"
  exit 0
fi
