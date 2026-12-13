<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useTripStore } from '../stores/tripStore';

const store = useTripStore();

const origin = ref('Phnom Penh');
const destination = ref('Kampot');
const departureTime = ref('2026-11-20T09:30');
const price = ref<number>(10);
const totalSeats = ref<number>(15);

const selectedManifestTripId = ref<string>('');
const formError = ref<string | null>(null);
const publishSuccess = ref<string | null>(null);
const isPublishing = ref(false);

onMounted(async () => {
  if (store.trips.length === 0) {
    await store.loadTrips();
  }
  const firstTrip = store.trips[0];
  if (firstTrip && !selectedManifestTripId.value) {
    selectedManifestTripId.value = firstTrip.id;
  }
});

const activeManifestTrip = computed(() => {
  if (store.trips.length === 0) return undefined;
  return (
    store.trips.find((t) => t.id === selectedManifestTripId.value) ?? store.trips[0]
  );
});

const manifestBookings = computed(() => {
  const trip = activeManifestTrip.value;
  if (!trip) return [];
  return store.bookings.filter((b) => b.tripId === trip.id);
});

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

async function handlePublishSchedule() {
  formError.value = null;
  publishSuccess.value = null;

  const cleanOrigin = origin.value.trim();
  const cleanDestination = destination.value.trim();

  if (!cleanOrigin || !cleanDestination) {
    formError.value = 'Please enter both Origin and Destination.';
    return;
  }

  if (cleanOrigin.toLowerCase() === cleanDestination.toLowerCase()) {
    formError.value = 'Origin and Destination must be different.';
    return;
  }

  if (!departureTime.value) {
    formError.value = 'Please select a Departure Date & Time.';
    return;
  }

  if (!Number.isFinite(price.value) || price.value <= 0) {
    formError.value = 'Ticket price must be greater than $0.';
    return;
  }

  if (!Number.isInteger(totalSeats.value) || totalSeats.value < 1 || totalSeats.value > 50) {
    formError.value = 'Total seats must be between 1 and 50.';
    return;
  }

  isPublishing.value = true;
  try {
    await store.addTrip({
      origin: cleanOrigin,
      destination: cleanDestination,
      departureTime: departureTime.value,
      price: price.value,
      totalSeats: totalSeats.value,
    });

    publishSuccess.value = `Published ${cleanOrigin} → ${cleanDestination} (${totalSeats.value} seats at $${price.value}).`;
    const latestTrip = store.trips[store.trips.length - 1];
    if (latestTrip) {
      selectedManifestTripId.value = latestTrip.id;
    }
  } catch (err) {
    formError.value = err instanceof Error ? err.message : 'Failed to publish schedule.';
  } finally {
    isPublishing.value = false;
  }
}
</script>

<template>
  <div class="operator-page">
    <div class="page-header">
      <div>
        <p class="eyebrow">Fleet & Dispatch</p>
        <h1>Operator Dashboard</h1>
      </div>
    </div>

    <div class="operator-grid">
      <!-- Sketch 4: ADD TRIP SCHEDULE -->
      <section class="card" aria-labelledby="add-schedule-heading">
        <h2 id="add-schedule-heading" class="card-title">ADD TRIP SCHEDULE</h2>

        <form class="schedule-form" @submit.prevent="handlePublishSchedule">
          <div class="row-two">
            <div class="field">
              <label for="op-origin">Origin</label>
              <input
                id="op-origin"
                v-model="origin"
                type="text"
                list="op-cities"
                placeholder="Phnom Penh"
                required
              />
            </div>

            <div class="field">
              <label for="op-destination">Destination</label>
              <input
                id="op-destination"
                v-model="destination"
                type="text"
                list="op-cities"
                placeholder="Kampot"
                required
              />
            </div>
          </div>

          <datalist id="op-cities">
            <option value="Phnom Penh" />
            <option value="Kampot" />
          </datalist>

          <div class="field">
            <label for="op-departure">Departure Time and Date</label>
            <input
              id="op-departure"
              v-model="departureTime"
              type="datetime-local"
              required
            />
          </div>

          <div class="row-two">
            <div class="field">
              <label for="op-seats">Total Seats</label>
              <input
                id="op-seats"
                v-model.number="totalSeats"
                type="number"
                min="1"
                max="50"
                required
              />
            </div>

            <div class="field">
              <label for="op-price">Price ($ USD)</label>
              <input
                id="op-price"
                v-model.number="price"
                type="number"
                min="1"
                step="1"
                required
              />
            </div>
          </div>

          <p v-if="formError" class="msg msg-error">{{ formError }}</p>
          <p v-if="publishSuccess" class="msg msg-success">{{ publishSuccess }}</p>

          <button
            type="submit"
            class="btn-primary"
            :disabled="isPublishing"
          >
            {{ isPublishing ? 'PUBLISHING...' : 'PUBLISH SCHEDULE' }}
          </button>
        </form>
      </section>

      <!-- Sketch 5: ACTIVE TRIP MANIFESTS & PASSENGER LIST -->
      <section class="card" aria-labelledby="manifests-heading">
        <h2 id="manifests-heading" class="card-title">ACTIVE TRIP MANIFESTS</h2>

        <div v-if="store.trips.length === 0" class="empty-note">
          No active trips yet. Publish a schedule on the left to get started.
        </div>

        <div v-else class="manifest-content">
          <div class="trip-selector-list">
            <button
              v-for="trip in store.trips"
              :key="trip.id"
              type="button"
              class="trip-pill-btn"
              :class="{ active: activeManifestTrip?.id === trip.id }"
              @click="selectedManifestTripId = trip.id"
            >
              <span class="pill-id">{{ trip.id }}</span>
              <strong>{{ trip.origin }} → {{ trip.destination }}</strong>
              <small>{{ formatDeparture(trip.departureTime) }} · {{ trip.availableSeats }}/{{ trip.totalSeats }} seats left</small>
            </button>
          </div>

          <div v-if="activeManifestTrip" class="passenger-box">
            <div class="passenger-box-head">
              <h3>PASSENGER LIST — {{ activeManifestTrip.id }}</h3>
              <span class="seats-tag">
                Seats Left: {{ activeManifestTrip.availableSeats }} / {{ activeManifestTrip.totalSeats }}
              </span>
            </div>

            <p v-if="manifestBookings.length === 0" class="empty-note">
              No passenger bookings for this trip yet.
            </p>

            <div v-else class="table-wrap">
              <table class="manifest-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Seats</th>
                    <th>Phone</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="booking in manifestBookings" :key="booking.id">
                    <td>{{ booking.passengerName }}</td>
                    <td>{{ booking.seatsBooked }} (${{ booking.totalAmount }})</td>
                    <td>{{ booking.passengerPhone }}</td>
                    <td>
                      <span
                        class="status-pill"
                        :class="booking.status === 'CONFIRMED' ? 'confirmed' : 'cancelled'"
                      >
                        {{ booking.status }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.operator-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.eyebrow {
  margin: 0 0 0.2rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #2563eb;
}

.page-header h1 {
  margin: 0;
  font-size: 1.55rem;
  color: #0f172a;
}

.operator-grid {
  display: grid;
  grid-template-columns: 0.95fr 1.25fr;
  gap: 1.35rem;
  align-items: start;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.35rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.card-title {
  margin: 0 0 1.1rem;
  font-size: 1.05rem;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #0f172a;
}

.schedule-form {
  display: flex;
  flex-direction: column;
  gap: 0.95rem;
}

.row-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.field label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
}

.field input {
  padding: 0.62rem 0.78rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.92rem;
  color: #0f172a;
  background: #ffffff;
}

.field input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.msg {
  margin: 0;
  padding: 0.65rem 0.8rem;
  border-radius: 8px;
  font-size: 0.86rem;
  font-weight: 600;
}

.msg-error {
  background: #fef2f2;
  color: #991b1b;
  border: 1px solid #fecaca;
}

.msg-success {
  background: #f0fdf4;
  color: #166534;
  border: 1px solid #bbf7d0;
}

.btn-primary {
  background: #1d4ed8;
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 0.72rem 1.1rem;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: #1e40af;
}

.btn-primary:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.manifest-content {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.trip-selector-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  max-height: 220px;
  overflow-y: auto;
}

.trip-pill-btn {
  text-align: left;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 0.65rem 0.85rem;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  cursor: pointer;
  color: #0f172a;
}

.trip-pill-btn.active {
  background: #eff6ff;
  border-color: #2563eb;
}

.pill-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.75rem;
  color: #2563eb;
  font-weight: 700;
}

.trip-pill-btn small {
  color: #475569;
  font-size: 0.8rem;
}

.passenger-box {
  border-top: 1px solid #e2e8f0;
  padding-top: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.passenger-box-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.passenger-box-head h3 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 800;
  color: #0f172a;
}

.seats-tag {
  font-size: 0.8rem;
  font-weight: 700;
  color: #1e40af;
  background: #dbeafe;
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
}

.empty-note {
  margin: 0;
  color: #64748b;
  font-size: 0.9rem;
}

.table-wrap {
  overflow-x: auto;
}

.manifest-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.manifest-table th,
.manifest-table td {
  text-align: left;
  padding: 0.6rem 0.55rem;
  border-bottom: 1px solid #f1f5f9;
  color: #1e293b;
}

.manifest-table th {
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #64748b;
}

.status-pill {
  font-size: 0.72rem;
  font-weight: 800;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
}

.status-pill.confirmed {
  background: #dcfce7;
  color: #166534;
}

.status-pill.cancelled {
  background: #fee2e2;
  color: #991b1b;
}

@media (max-width: 900px) {
  .operator-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .row-two {
    grid-template-columns: 1fr;
  }
}
</style>