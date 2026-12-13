<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useTripStore } from '../stores/tripStore';

interface PassengerFormEntry {
  seatNumber: number;
  fullName: string;
  phoneNumber: string;
}

const KHR_RATE = 4100;
const ABA_KHR_ACCOUNT = '007 794 766';
const ABA_USD_ACCOUNT = '007 794 765';
const ABA_RECEIVER_NAME = 'ROTHSOPHEA CHIN';

const route = useRoute();
const router = useRouter();
const store = useTripStore();

const tripId = computed(() => String(route.params.id ?? ''));
const trip = computed(() => store.getTripById(tripId.value));

const selectedSeatNumbers = ref<number[]>([]);
const passengerForms = ref<PassengerFormEntry[]>([]);
const isBookingModalOpen = ref(false);
const modalStep = ref<'passengers' | 'payment'>('passengers');
const hasPaidQr = ref(false);
const qrImageMissing = ref(false);
const paymentProofFile = ref<File | null>(null);
const paymentProofPreviewUrl = ref<string | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);

const formError = ref<string | null>(null);
const bookingSuccess = ref<string | null>(null);
const hasJustBooked = ref(false);
const isSubmitting = ref(false);

function triggerFilePicker() {
  fileInputRef.value?.click();
}

function clearPaymentProof() {
  if (paymentProofPreviewUrl.value) {
    URL.revokeObjectURL(paymentProofPreviewUrl.value);
  }
  paymentProofFile.value = null;
  paymentProofPreviewUrl.value = null;
  if (fileInputRef.value) {
    fileInputRef.value.value = '';
  }
}

function handlePaymentFileChange(event: Event) {
  const input = event.target as HTMLInputElement | null;
  const file = input?.files?.[0] ?? null;
  formError.value = null;

  clearPaymentProof();
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    formError.value = 'Please upload a valid image file (PNG, JPG, WEBP).';
    if (input) input.value = '';
    return;
  }

  paymentProofFile.value = file;
  paymentProofPreviewUrl.value = URL.createObjectURL(file);
}

onBeforeUnmount(() => {
  clearPaymentProof();
});

onMounted(async () => {
  if (store.trips.length === 0) {
    await store.loadTrips();
  }
});

watch(
  selectedSeatNumbers,
  (nextSeats) => {
    const existingBySeat = new Map(
      passengerForms.value.map((entry) => [entry.seatNumber, entry])
    );

    passengerForms.value = nextSeats.map((seatNumber) => {
      const existing = existingBySeat.get(seatNumber);
      return (
        existing ?? {
          seatNumber,
          fullName: '',
          phoneNumber: '',
        }
      );
    });
  },
  { immediate: true }
);

watch(tripId, () => {
  selectedSeatNumbers.value = [];
  passengerForms.value = [];
  isBookingModalOpen.value = false;
  modalStep.value = 'passengers';
  hasPaidQr.value = false;
  clearPaymentProof();
  formError.value = null;
  bookingSuccess.value = null;
  hasJustBooked.value = false;
});

const bookedSeatSet = computed<Set<number>>(() => {
  const booked = new Set<number>();
  if (!trip.value) return booked;

  const bookedCount = Math.max(0, trip.value.totalSeats - trip.value.availableSeats);
  for (let seatNum = 1; seatNum <= bookedCount && seatNum <= trip.value.totalSeats; seatNum += 1) {
    booked.add(seatNum);
  }
  return booked;
});

const seatByNumber = computed(() => {
  const map = new Map<number, { number: number; isBooked: boolean; isSelected: boolean }>();
  const total = Math.max(15, trip.value?.totalSeats ?? 15);
  for (let number = 1; number <= total; number += 1) {
    map.set(number, {
      number,
      isBooked: bookedSeatSet.value.has(number),
      isSelected: selectedSeatNumbers.value.includes(number),
    });
  }
  return map;
});

function getSeat(seatNumber: number) {
  return (
    seatByNumber.value.get(seatNumber) ?? {
      number: seatNumber,
      isBooked: false,
      isSelected: false,
    }
  );
}

const seatCount = computed(() => selectedSeatNumbers.value.length);

const seatDisplayText = computed(() => {
  if (selectedSeatNumbers.value.length === 0) return 'None selected';
  return selectedSeatNumbers.value.map((num) => `Seat ${num}`).join(', ');
});

const totalAmount = computed(() => {
  if (!trip.value) return 0;
  return seatCount.value * trip.value.price;
});

const totalKhrAmount = computed(() =>
  (totalAmount.value * KHR_RATE).toLocaleString('en-US')
);

function handleSeatClick(seatNumber: number) {
  const seat = getSeat(seatNumber);
  if (seat.isBooked || isSubmitting.value) return;

  formError.value = null;
  bookingSuccess.value = null;
  hasJustBooked.value = false;

  const alreadySelected = selectedSeatNumbers.value.includes(seatNumber);
  if (alreadySelected) {
    selectedSeatNumbers.value = selectedSeatNumbers.value.filter((num) => num !== seatNumber);
    if (selectedSeatNumbers.value.length === 0) {
      isBookingModalOpen.value = false;
      modalStep.value = 'passengers';
    }
    return;
  }

  if (trip.value && selectedSeatNumbers.value.length >= trip.value.availableSeats) {
    formError.value = `Only ${trip.value.availableSeats} seat(s) left on this trip.`;
    isBookingModalOpen.value = true;
    return;
  }

  selectedSeatNumbers.value = [...selectedSeatNumbers.value, seatNumber].sort((a, b) => a - b);
  modalStep.value = 'passengers';
  hasPaidQr.value = false;
  clearPaymentProof();
  isBookingModalOpen.value = true;
}

function openBookingModal() {
  formError.value = null;
  if (seatCount.value === 0) {
    formError.value = 'Select at least one available seat first to reserve.';
  }
  modalStep.value = 'passengers';
  isBookingModalOpen.value = true;
}

function closeBookingModal() {
  if (isSubmitting.value) return;
  isBookingModalOpen.value = false;
}

function formatDeparture(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function proceedToPayment() {
  formError.value = null;

  if (!trip.value) {
    formError.value = 'Trip not found.';
    return;
  }

  if (passengerForms.value.length < 1) {
    formError.value = 'Please select at least one available seat.';
    return;
  }

  if (passengerForms.value.length > trip.value.availableSeats) {
    formError.value = `Only ${trip.value.availableSeats} seat(s) available.`;
    return;
  }

  for (let i = 0; i < passengerForms.value.length; i += 1) {
    const entry = passengerForms.value[i]!;
    const cleanName = entry.fullName.trim();
    const cleanPhone = entry.phoneNumber.trim();

    if (cleanName.length < 2) {
      formError.value = `Please enter Full Name for Passenger ${i + 1} (Seat ${entry.seatNumber}).`;
      return;
    }

    if (cleanPhone.length < 7) {
      formError.value = `Please enter a valid Phone Number for Passenger ${i + 1} (Seat ${entry.seatNumber}).`;
      return;
    }
  }

  hasPaidQr.value = false;
  modalStep.value = 'payment';
}

async function handleConfirmBookingAfterPayment() {
  formError.value = null;
  bookingSuccess.value = null;

  if (!trip.value) {
    formError.value = 'Trip not found.';
    return;
  }

  if (!paymentProofFile.value) {
    formError.value = 'Please upload a photo of your payment receipt before confirming.';
    return;
  }

  if (!hasPaidQr.value) {
    formError.value = 'Please confirm that you have completed the ABA KHQR payment first.';
    return;
  }

  const primaryPassenger = passengerForms.value[0]!;
  const combinedNames = passengerForms.value
    .map((entry) => `${entry.fullName.trim()} (#${entry.seatNumber})`)
    .join(', ');
  const combinedPhones = passengerForms.value
    .map((entry) => entry.phoneNumber.trim())
    .join(' / ');

  const bookedSummary = `${seatDisplayText.value} ($${totalAmount.value})`;
  isSubmitting.value = true;

  try {
    await store.bookSeats({
      tripId: trip.value.id,
      passengerName:
        passengerForms.value.length === 1
          ? primaryPassenger.fullName.trim()
          : combinedNames,
      passengerPhone:
        passengerForms.value.length === 1
          ? primaryPassenger.phoneNumber.trim()
          : combinedPhones,
      seatsBooked: passengerForms.value.length,
      totalAmount: totalAmount.value,
    });

    selectedSeatNumbers.value = [];
    passengerForms.value = [];
    hasPaidQr.value = false;
    clearPaymentProof();
    modalStep.value = 'passengers';
    isBookingModalOpen.value = false;
    hasJustBooked.value = true;
    bookingSuccess.value = `Paid & confirmed ${bookedSummary} for ${combinedNames}.`;
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Unable to complete booking.';
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <div class="seat-picker-page">
    <!-- Top Bar -->
    <div class="sub-header">
      <div class="sub-header-left">
        <RouterLink to="/" class="icon-back" aria-label="Back to trips">‹</RouterLink>
        <div>
          <h1 class="screen-title">Select Seat</h1>
          <p v-if="trip" class="route-sub">
            {{ trip.origin }} → {{ trip.destination }} · {{ formatDeparture(trip.departureTime) }}
          </p>
        </div>
      </div>

      <div class="sub-header-right">
        <span v-if="trip" class="trip-chip">{{ trip.id }} · ${{ trip.price }}/seat</span>
        <button type="button" class="ghost-link" @click="router.push('/bookings')">
          My Bookings
        </button>
      </div>
    </div>

    <section v-if="store.isLoading" class="state-card">
      <p>Loading minivan seat map...</p>
    </section>

    <section v-else-if="!trip" class="state-card">
      <h2>Trip Not Found</h2>
      <p>Could not find trip "{{ tripId }}".</p>
      <RouterLink to="/" class="btn-teal">Back to Trips</RouterLink>
    </section>

    <template v-else>
      <p v-if="bookingSuccess" class="banner-success">{{ bookingSuccess }}</p>

      <!-- Legend Row -->
      <div class="legend-strip" role="group" aria-label="Seat status legend">
        <div class="legend-item">
          <span class="seat-icon legend-available"></span>
          <span>Available</span>
        </div>
        <div class="legend-item">
          <span class="seat-icon legend-selected"></span>
          <span>Selected</span>
        </div>
        <div class="legend-item">
          <span class="seat-icon legend-booked"></span>
          <span>Booked</span>
        </div>
      </div>

      <!-- 15-Seat Cabin -->
      <div class="cabin-shell">
        <div class="cabin-body">
          <div class="cabin-row front-row">
            <div class="steering-wheel" title="Driver position" aria-label="Driver steering wheel">
              <svg viewBox="0 0 48 48" width="34" height="34" fill="none" stroke="currentColor" stroke-width="3">
                <circle cx="24" cy="24" r="18" />
                <circle cx="24" cy="24" r="5" />
                <line x1="6" y1="22" x2="19" y2="23" />
                <line x1="42" y1="22" x2="29" y2="23" />
                <line x1="24" y1="29" x2="24" y2="42" />
              </svg>
            </div>

            <button
              v-for="num in [1, 2]"
              :key="num"
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(num).isBooked,
                'seat-selected': getSeat(num).isSelected,
              }"
              :disabled="getSeat(num).isBooked"
              @click="handleSeatClick(num)"
            >
              <span class="seat-num">{{ num }}</span>
            </button>
          </div>

          <div class="cabin-row three-col">
            <button
              v-for="num in [3, 4, 5]"
              :key="num"
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(num).isBooked,
                'seat-selected': getSeat(num).isSelected,
              }"
              :disabled="getSeat(num).isBooked"
              @click="handleSeatClick(num)"
            >
              <span class="seat-num">{{ num }}</span>
            </button>
          </div>

          <div class="cabin-row four-col">
            <button
              v-for="num in [6, 7]"
              :key="num"
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(num).isBooked,
                'seat-selected': getSeat(num).isSelected,
              }"
              :disabled="getSeat(num).isBooked"
              @click="handleSeatClick(num)"
            >
              <span class="seat-num">{{ num }}</span>
            </button>

            <span class="aisle-gap" aria-hidden="true"></span>

            <button
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(8).isBooked,
                'seat-selected': getSeat(8).isSelected,
              }"
              :disabled="getSeat(8).isBooked"
              @click="handleSeatClick(8)"
            >
              <span class="seat-num">8</span>
            </button>
          </div>

          <div class="cabin-row four-col">
            <button
              v-for="num in [9, 10]"
              :key="num"
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(num).isBooked,
                'seat-selected': getSeat(num).isSelected,
              }"
              :disabled="getSeat(num).isBooked"
              @click="handleSeatClick(num)"
            >
              <span class="seat-num">{{ num }}</span>
            </button>

            <span class="aisle-gap" aria-hidden="true"></span>

            <button
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(11).isBooked,
                'seat-selected': getSeat(11).isSelected,
              }"
              :disabled="getSeat(11).isBooked"
              @click="handleSeatClick(11)"
            >
              <span class="seat-num">11</span>
            </button>
          </div>

          <div class="cabin-row four-col">
            <button
              v-for="num in [12, 13, 14, 15]"
              :key="num"
              type="button"
              class="van-seat"
              :class="{
                'seat-booked': getSeat(num).isBooked,
                'seat-selected': getSeat(num).isSelected,
              }"
              :disabled="getSeat(num).isBooked"
              @click="handleSeatClick(num)"
            >
              <span class="seat-num">{{ num }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Bottom Action Bar -->
      <div class="bottom-action-bar">
        <template v-if="hasJustBooked">
          <div class="bottom-summary">
            <span>Reservation confirmed</span>
            <strong>Ready in My Bookings</strong>
          </div>
          <button
            type="button"
            class="btn-teal"
            @click="router.push('/bookings')"
          >
            View My Ticket
          </button>
        </template>

        <template v-else>
          <div class="bottom-summary">
            <span>{{ seatDisplayText }}</span>
            <strong>${{ totalAmount }}</strong>
          </div>
          <button
            type="button"
            class="btn-teal"
            :disabled="trip.availableSeats === 0"
            @click="openBookingModal"
          >
            {{ seatCount > 0 ? `Continue (${seatCount})` : 'Continue' }}
          </button>
        </template>
      </div>

      <!-- Pop-Up Booking & Payment Modal -->
      <div
        v-if="isBookingModalOpen"
        class="modal-backdrop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-booking-title"
        @click.self="closeBookingModal"
      >
        <div class="modal-card">
          <div class="modal-top">
            <div>
              <p class="modal-kicker">
                {{ modalStep === 'passengers' ? 'Step 1 of 2 · Passengers' : 'Step 2 of 2 · Pay First' }}
              </p>
              <h2 id="popup-booking-title">
                {{
                  modalStep === 'passengers'
                    ? `Reserve ${seatCount} ${seatCount === 1 ? 'Seat' : 'Seats'}`
                    : 'Scan ABA KHQR to Pay'
                }}
              </h2>
            </div>
            <button
              type="button"
              class="close-btn"
              aria-label="Close booking form"
              @click="closeBookingModal"
            >
              ✕
            </button>
          </div>

          <div class="mini-summary">
            <div><strong>Route:</strong> {{ trip.origin }} → {{ trip.destination }}</div>
            <div><strong>Seats:</strong> {{ seatDisplayText }}</div>
            <div><strong>USD Total:</strong> ${{ totalAmount }}</div>
            <div><strong>Est. KHR:</strong> {{ totalKhrAmount }} ៛</div>
          </div>

          <!-- STEP 1: PASSENGER INFO -->
          <form
            v-if="modalStep === 'passengers'"
            class="popup-form"
            @submit.prevent="proceedToPayment"
          >
            <div class="passengers-scroll">
              <div
                v-for="(entry, index) in passengerForms"
                :key="entry.seatNumber"
                class="passenger-block"
              >
                <div class="passenger-block-header">
                  <span>Passenger {{ index + 1 }}</span>
                  <span class="seat-pill">Seat {{ entry.seatNumber }} · ${{ trip.price }}</span>
                </div>

                <div class="form-field">
                  <label :for="`passenger-name-${entry.seatNumber}`">Full Name</label>
                  <input
                    :id="`passenger-name-${entry.seatNumber}`"
                    v-model="entry.fullName"
                    type="text"
                    :placeholder="`Passenger ${index + 1} full name`"
                    required
                  />
                </div>

                <div class="form-field">
                  <label :for="`passenger-phone-${entry.seatNumber}`">Phone Number</label>
                  <input
                    :id="`passenger-phone-${entry.seatNumber}`"
                    v-model="entry.phoneNumber"
                    type="tel"
                    placeholder="e.g. 012 345 678"
                    required
                  />
                </div>
              </div>
            </div>

            <p v-if="formError" class="form-error">{{ formError }}</p>

            <div class="popup-actions">
              <button
                type="button"
                class="btn-cancel-modal"
                @click="closeBookingModal"
              >
                Pick More Seats
              </button>
              <button type="submit" class="btn-teal">
                Pay ${{ totalAmount }} Now
              </button>
            </div>
          </form>

          <!-- STEP 2: ABA KHQR PAYMENT + CLEAN RECEIPT UPLOAD BEFORE CONFIRMING BOOKING -->
          <div v-else class="payment-step">
            <div class="khqr-card">
              <div class="khqr-header">KHQR · ABA PAY</div>
              <div class="khqr-body">
                <div class="khqr-merchant">{{ ABA_RECEIVER_NAME }}</div>
                <div class="khqr-amount">
                  <strong>${{ totalAmount }}.00</strong>
                  <span>≈ {{ totalKhrAmount }} KHR</span>
                </div>

                <img
                  v-if="!qrImageMissing"
                  src="/aba-qr.png"
                  alt="ABA KHQR Payment QR Code"
                  class="khqr-image"
                  @error="qrImageMissing = true"
                />
                <div v-else class="khqr-placeholder">
                  <p>Place your QR image at <code>frontend/public/aba-qr.png</code></p>
                  <span>Payable to {{ ABA_RECEIVER_NAME }}</span>
                </div>

                <div class="account-lines">
                  <div><span>ABA KHR:</span> <strong>{{ ABA_KHR_ACCOUNT }}</strong></div>
                  <div><span>ABA USD:</span> <strong>{{ ABA_USD_ACCOUNT }}</strong></div>
                </div>
              </div>
            </div>

            <div class="upload-box">
              <div class="upload-header-row">
                <span class="upload-label">Payment Photo / Receipt *</span>
                <span class="upload-hint">PNG, JPG, WEBP</span>
              </div>

              <input
                ref="fileInputRef"
                type="file"
                accept="image/*"
                class="sr-file-input"
                @change="handlePaymentFileChange"
              />

              <div class="upload-action-row">
                <button
                  type="button"
                  class="upload-pick-btn"
                  @click="triggerFilePicker"
                >
                  <span aria-hidden="true">↑</span>
                  <span>{{ paymentProofFile ? 'Change Photo' : 'Choose Payment Photo' }}</span>
                </button>

                <span class="upload-status-text">
                  {{ paymentProofFile ? paymentProofFile.name : 'No receipt selected' }}
                </span>
              </div>

              <div v-if="paymentProofPreviewUrl && paymentProofFile" class="preview-card">
                <img
                  :src="paymentProofPreviewUrl"
                  alt="Uploaded payment receipt preview"
                  class="receipt-preview"
                />
                <div class="preview-meta">
                  <span class="file-name">{{ paymentProofFile.name }}</span>
                  <button
                    type="button"
                    class="remove-file-btn"
                    @click="clearPaymentProof"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>

            <label class="paid-check">
              <input v-model="hasPaidQr" type="checkbox" />
              <span>I have completed the transfer of <strong>${{ totalAmount }}</strong> via ABA KHQR.</span>
            </label>

            <p v-if="formError" class="form-error">{{ formError }}</p>

            <div class="popup-actions">
              <button
                type="button"
                class="btn-cancel-modal"
                :disabled="isSubmitting"
                @click="modalStep = 'passengers'"
              >
                Back
              </button>
              <button
                type="button"
                class="btn-teal"
                :disabled="isSubmitting || !hasPaidQr || !paymentProofFile"
                @click="handleConfirmBookingAfterPayment"
              >
                {{ isSubmitting ? 'Confirming...' : 'Confirm Booking' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.seat-picker-page {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 540px;
  margin: 0 auto;
  padding-bottom: 1.5rem;
}

.sub-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  background: #ffffff;
  padding: 0.85rem 1rem;
  border-radius: 14px;
  border: 1px solid #e5e7eb;
}

.sub-header-left {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.icon-back {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  color: #111827;
  font-size: 1.4rem;
  font-weight: 500;
  background: #f3f4f6;
}

.screen-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: #111827;
}

.route-sub {
  margin: 0.1rem 0 0;
  font-size: 0.8rem;
  color: #6b7280;
}

.sub-header-right {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.trip-chip {
  font-size: 0.78rem;
  font-weight: 600;
  color: #0f766e;
  background: #f0fdfa;
  border: 1px solid #99f6e4;
  padding: 0.25rem 0.55rem;
  border-radius: 999px;
}

.ghost-link {
  border: none;
  background: transparent;
  color: #0d9488;
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
}

.banner-success {
  margin: 0;
  padding: 0.75rem 1rem;
  border-radius: 12px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #065f46;
  font-size: 0.9rem;
  font-weight: 600;
}

.legend-strip {
  display: flex;
  justify-content: center;
  gap: 1.5rem;
  background: #ffffff;
  padding: 0.7rem 1rem;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
  font-size: 0.85rem;
  color: #4b5563;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.seat-icon {
  width: 22px;
  height: 22px;
  border-radius: 5px;
  display: inline-block;
}

.legend-available {
  border: 2px solid #cbd5e1;
  background: #f8fafc;
}

.legend-selected {
  border: 2px solid #0d9488;
  background: #2dd4bf;
}

.legend-booked {
  border: 2px solid #dc2626;
  background: #ef4444;
}

.cabin-shell {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 22px;
  padding: 1.25rem 1rem;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.cabin-body {
  border: 1.5px solid #e5e7eb;
  border-radius: 24px;
  padding: 1.25rem 1rem;
  max-width: 340px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  background: #fcfcfd;
}

.cabin-row {
  display: grid;
  gap: 0.65rem;
  align-items: center;
}

.front-row {
  grid-template-columns: repeat(3, 1fr);
  margin-bottom: 0.25rem;
}

.three-col {
  grid-template-columns: repeat(3, 1fr);
  max-width: 215px;
}

.four-col {
  grid-template-columns: repeat(4, 1fr);
}

.steering-wheel {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 52px;
  color: #9ca3af;
}

.aisle-gap {
  display: block;
}

.van-seat {
  position: relative;
  height: 54px;
  border-radius: 10px;
  border: 2px solid #e2e8f0;
  background: #f1f5f9;
  color: #64748b;
  font-weight: 700;
  font-size: 0.95rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease, background-color 0.12s ease;
}

.van-seat:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: #94a3b8;
}

.van-seat.seat-booked {
  background: #ef4444;
  border-color: #dc2626;
  color: #ffffff;
  cursor: not-allowed;
}

.van-seat.seat-selected {
  background: #14b8a6;
  border-color: #0f766e;
  color: #ffffff;
}

.seat-num {
  position: relative;
  z-index: 1;
  line-height: 1;
}

.bottom-action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 0.75rem 1rem;
}

.bottom-summary {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: 0.85rem;
  color: #4b5563;
}

.bottom-summary strong {
  font-size: 1.05rem;
  color: #111827;
}

.btn-teal {
  background: #42b8a8;
  color: #ffffff;
  border: none;
  border-radius: 999px;
  padding: 0.75rem 1.35rem;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-teal:hover:not(:disabled) {
  background: #339e90;
}

.btn-teal:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.state-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 1.5rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
}

/* Modal Pop-Up */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 50;
}

.modal-card {
  width: 100%;
  max-width: 470px;
  max-height: 92vh;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 18px;
  padding: 1.35rem;
  box-shadow: 0 20px 40px rgba(15, 23, 42, 0.24);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.modal-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.modal-kicker {
  margin: 0 0 0.15rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #0d9488;
}

.modal-top h2 {
  margin: 0;
  font-size: 1.2rem;
  color: #111827;
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 999px;
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  color: #374151;
  font-weight: 700;
  cursor: pointer;
}

.mini-summary {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.45rem 0.75rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 0.75rem 0.9rem;
  font-size: 0.84rem;
  color: #334155;
}

.popup-form,
.payment-step {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.passengers-scroll {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  max-height: 290px;
  overflow-y: auto;
  padding-right: 0.15rem;
}

.passenger-block {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  border-radius: 12px;
  padding: 0.8rem 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.passenger-block-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.86rem;
  font-weight: 700;
  color: #0f172a;
}

.seat-pill {
  font-size: 0.76rem;
  font-weight: 700;
  color: #0f766e;
  background: #ccfbf1;
  padding: 0.18rem 0.55rem;
  border-radius: 999px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
}

.form-field label {
  font-size: 0.82rem;
  font-weight: 600;
  color: #374151;
}

.form-field input {
  padding: 0.58rem 0.72rem;
  border: 1px solid #d1d5db;
  border-radius: 9px;
  font-size: 0.9rem;
  color: #111827;
  background: #ffffff;
}

/* KHQR Card */
.khqr-card {
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  overflow: hidden;
  background: #ffffff;
}

.khqr-header {
  background: #dc2626;
  color: #ffffff;
  font-weight: 800;
  font-size: 0.82rem;
  letter-spacing: 0.08em;
  text-align: center;
  padding: 0.45rem 0.75rem;
}

.khqr-body {
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.55rem;
  text-align: center;
}

.khqr-merchant {
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: #0f172a;
}

.khqr-amount {
  display: flex;
  align-items: baseline;
  gap: 0.5rem;
}

.khqr-amount strong {
  font-size: 1.3rem;
  color: #0f172a;
}

.khqr-amount span {
  font-size: 0.82rem;
  color: #64748b;
  font-weight: 600;
}

.khqr-image {
  width: 190px;
  height: auto;
  border-radius: 10px;
  border: 1px solid #e5e7eb;
}

.khqr-placeholder {
  width: 100%;
  padding: 0.9rem;
  border: 1.5px dashed #cbd5e1;
  border-radius: 10px;
  background: #f8fafc;
  font-size: 0.8rem;
  color: #475569;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.account-lines {
  width: 100%;
  border-top: 1px dashed #e2e8f0;
  padding-top: 0.55rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  font-size: 0.8rem;
  color: #334155;
}

.account-lines div {
  display: flex;
  justify-content: space-between;
}

/* Clean Custom Upload Button */
.upload-box {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 12px;
  padding: 0.8rem 0.9rem;
}

.upload-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.upload-label {
  font-size: 0.84rem;
  font-weight: 700;
  color: #0f172a;
}

.upload-hint {
  font-size: 0.74rem;
  font-weight: 600;
  color: #64748b;
}

.sr-file-input {
  display: none;
}

.upload-action-row {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
}

.upload-pick-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  background: #ffffff;
  color: #0f766e;
  border: 1.5px solid #14b8a6;
  border-radius: 10px;
  padding: 0.52rem 0.9rem;
  font-size: 0.84rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.upload-pick-btn:hover {
  background: #f0fdfa;
  border-color: #0d9488;
}

.upload-status-text {
  font-size: 0.8rem;
  color: #475569;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 210px;
}

.preview-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.25rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.5rem;
}

.receipt-preview {
  width: 56px;
  height: 56px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.preview-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.file-name {
  font-size: 0.8rem;
  font-weight: 600;
  color: #1e293b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.remove-file-btn {
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  border-radius: 6px;
  padding: 0.25rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}

.paid-check {
  display: flex;
  align-items: flex-start;
  gap: 0.55rem;
  font-size: 0.84rem;
  color: #1e293b;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 0.65rem 0.75rem;
  border-radius: 10px;
  cursor: pointer;
}

.paid-check input {
  margin-top: 0.15rem;
}

.form-error {
  margin: 0;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 0.84rem;
  font-weight: 600;
}

.popup-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 0.15rem;
}

.btn-cancel-modal {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  border-radius: 999px;
  padding: 0.68rem 1.05rem;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}
</style>