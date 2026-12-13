#!/usr/bin/env zsh

REPORT_FILE="api-test-report.txt"
: > "$REPORT_FILE"

run_test() {
  local title="$1"
  local method="$2"
  local path="$3"
  local data="${4:-}"

  {
    echo "============================================================"
    echo "TEST: $title"
    echo "COMMAND: $method http://localhost:4000$path"
    if [ -n "$data" ]; then
      echo "PAYLOAD: $data"
    fi
    echo "------------------------------------------------------------"
    if [ -n "$data" ]; then
      /usr/bin/curl -i -s -X "$method" "http://localhost:4000$path" \
        -H "Content-Type: application/json" \
        -d "$data"
    else
      /usr/bin/curl -i -s -X "$method" "http://localhost:4000$path"
    fi
    echo ""
    echo ""
  } >> "$REPORT_FILE"
}

run_test "Get all trips" "GET" "/trips"
run_test "Get single trip (trip-kpt-pp-0800)" "GET" "/trips/trip-kpt-pp-0800"

run_test "Create a test trip" "POST" "/trips" '{
  "id": "trip-test-0900",
  "origin": "Kampot",
  "destination": "Phnom Penh",
  "departureTime": "2026-12-21T02:00:00.000Z",
  "price": 12,
  "totalSeats": 15,
  "availableSeats": 15
}'

run_test "Update test trip price and available seats" "PATCH" "/trips/trip-test-0900" '{
  "price": 10,
  "availableSeats": 15
}'

CREATED_BOOKING=$(/usr/bin/curl -s -X POST "http://localhost:4000/bookings" \
  -H "Content-Type: application/json" \
  -d '{
    "tripId": "trip-test-0900",
    "userId": null,
    "paymentMethod": "ABA_KHQR",
    "paymentReceiptUrl": "/uploads/test-receipt.png",
    "passengers": [
      {
        "seatNumber": 1,
        "fullName": "Dara Sok",
        "phoneNumber": "012345678"
      }
    ]
  }')

run_test "Create second booking on trip-test-0900 (seat 2)" "POST" "/bookings" '{
  "tripId": "trip-test-0900",
  "userId": null,
  "paymentMethod": "ABA_KHQR",
  "paymentReceiptUrl": "/uploads/test-receipt.png",
  "passengers": [
    {
      "seatNumber": 2,
      "fullName": "Bopha Chan",
      "phoneNumber": "098765432"
    }
  ]
}'

BOOKING_ID=$(printf '%s' "$CREATED_BOOKING" | node -e "const fs=require('fs'); const raw=fs.readFileSync(0,'utf8').trim(); try { const d=JSON.parse(raw); console.log(d.id ?? ''); } catch { console.log(''); }")

run_test "Reject duplicate seat 1 on trip-test-0900" "POST" "/bookings" '{
  "tripId": "trip-test-0900",
  "userId": null,
  "paymentMethod": "ABA_KHQR",
  "paymentReceiptUrl": "/uploads/test-receipt.png",
  "passengers": [
    {
      "seatNumber": 1,
      "fullName": "Duplicate Passenger",
      "phoneNumber": "010111222"
    }
  ]
}'

run_test "Reject invalid/non-whitelisted booking payload" "POST" "/bookings" '{
  "tripId": "trip-test-0900",
  "unknownField": "should-fail"
}'

run_test "Get all bookings" "GET" "/bookings"

if [ -n "$BOOKING_ID" ]; then
  run_test "Get booking by ID $BOOKING_ID" "GET" "/bookings/$BOOKING_ID"
  run_test "Update payment status to VERIFIED for booking $BOOKING_ID" "PATCH" "/bookings/$BOOKING_ID/payment-status" '{
    "paymentStatus": "VERIFIED"
  }'
  run_test "Delete booking $BOOKING_ID and restore seat" "DELETE" "/bookings/$BOOKING_ID"
fi

run_test "Delete test trip trip-test-0900" "DELETE" "/trips/trip-test-0900"

echo "Saved full test log to $(pwd)/$REPORT_FILE"
