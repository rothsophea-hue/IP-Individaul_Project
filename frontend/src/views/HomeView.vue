<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useTripStore } from '../stores/tripStore';
import type { Trip } from '../types/booking';

const store = useTripStore();

// Draft inputs bound to the "FIND A TRIP" form
const originInput = ref('Phnom Penh');
const destinationInput = ref('Kampot');
const dateInput = ref('');

// Applied search criteria updated when clicking "SEARCH TRIP"
const appliedOrigin = ref('');
const appliedDestination = ref('');
const appliedDate = ref('');
const hasSearched = ref(false);

onMounted(async () => {
  if (store.trips.length === 0) {
    await store.loadTrips();
  }
});

function handleSearchTrip() {
  appliedOrigin.value = originInput.value.trim().toLowerCase();
  appliedDestination.value = destinationInput.value.trim().toLowerCase();
  appliedDate.value = dateInput.value.trim();
  hasSearched.value = true;
}

function handleShowAllTrips() {
  originInput.value = '';
  destinationInput.value = '';
  dateInput.value = '';
  appliedOrigin.value = '';
  appliedDestination.value = '';
  appliedDate.value = '';
  hasSearched.value = false;
}

function swapOriginDestination() {
  const previousOrigin = originInput.value;
  originInput.value = destinationInput.value;
  destinationInput.value = previousOrigin;
}

function toLocalDateKey(departureTime: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(departureTime)) {
    return departureTime.slice(0, 10);
  }
  const parsed = new Date(departureTime);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDepartureTime(departureTime: string): string {
  const parsed = new Date(departureTime);
  if (Number.isNaN(parsed.getTime())) {
    return departureTime;
  }
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const displayedTrips = computed<Trip[]>(() => {
  if (!hasSearched.value) {
    return store.trips;
  }

  return store.trips.filter((trip) => {
    const matchesOrigin =
      !appliedOrigin.value ||
      trip.origin.toLowerCase().includes(appliedOrigin.value);

    const matchesDestination =
      !appliedDestination.value ||
      trip.destination.toLowerCase().includes(appliedDestination.value);

    const matchesDate =
      !appliedDate.value || toLocalDateKey(trip.departureTime) === appliedDate.value;

    return matchesOrigin && matchesDestination && matchesDate;
  });
});
</script>

<template>
  <div class="booking-home">
    <!-- FIND A TRIP CARD -->
    <section class="find-trip-card" aria-labelledby="find-trip-title">
      <div class="card-header">
        <div>
          <p class="kicker">Kampot Minivan Booking</p>
          <h1 id="find-trip-title">FIND A TRIP</h1>
        </div>

        <div class="helper-actions">
          <button
            type="button"
            class="btn btn-light"
            :disabled="store.isLoading"
            @click="store.loadTrips(true)"
          >
            Test Error State
          </button>
          <button
            type="button"
            class="btn btn-light"
            :disabled="store.isLoading"
            @click="store.loadTrips(false)"
          >
            Reload Trips
          </button>
        </div>
      </div>

      <form class="search-grid" @submit.prevent="handleSearchTrip">
        <div class="input-group">
          <label for="origin">Origin</label>
          <input
            id="origin"
            v-model="originInput"
            type="text"
            list="city-options"
            placeholder="Phnom Penh"
          />
        </div>

        <button
          type="button"
          class="swap-button"
          title="Swap Origin and Destination"
          aria-label="Swap Origin and Destination"
          @click="swapOriginDestination"
        >
          ⇄
        </button>

        <div class="input-group">
          <label for="destination">Destination</label>
          <input
            id="destination"
            v-model="destinationInput"
            type="text"
            list="city-options"
            placeholder="Kampot"
          />
        </div>

        <div class="input-group">
          <label for="departure-date">Departure Date</label>
          <input
            id="departure-date"
            v-model="dateInput"
            type="date"
          />
        </div>

        <datalist id="city-options">
          <option value="Phnom Penh" />
          <option value="Kampot" />
        </datalist>

        <div class="search-actions">
          <button type="submit" class="btn btn-primary">SEARCH TRIP</button>
          <button type="button" class="btn btn-ghost" @click="handleShowAllTrips">
            All Trips
          </button>
        </div>
      </form>
    </section>

    <!-- LOADING / ERROR / EMPTY / RESULTS -->
    <section v-if="store.isLoading" class="status-panel">
      <p>Loading minivan trips...</p>
    </section>

    <section v-else-if="store.errorMessage" class="status-panel status-error">
      <p><strong>Error:</strong> {{ store.errorMessage }}</p>
      <button type="button" class="btn btn-primary" @click="store.loadTrips(false)">
        Retry Loading Trips
      </button>
    </section>

    <section v-else-if="displayedTrips.length === 0" class="status-panel">
      <p>No trips found for your selected route or date.</p>
      <button type="button" class="btn btn-light" @click="handleShowAllTrips">
        Show All Available Trips
      </button>
    </section>

    <section v-else class="results-panel" aria-labelledby="search-results-title">
      <div class="results-top">
        <h2 id="search-results-title">SEARCH TRIP</h2>
        <span class="badge">{{ displayedTrips.length }} available</span>
      </div>

      <div class="trips-stack">
        <article
          v-for="trip in displayedTrips"
          :key="trip.id"
          class="trip-item-card"
        >
          <div class="trip-details">
            <div class="route-heading">
              <span>{{ trip.origin }}</span>
              <span class="route-arrow">→</span>
              <span>{{ trip.destination }}</span>
            </div>

            <div class="trip-specs">
              <p><strong>Departure:</strong> {{ formatDepartureTime(trip.departureTime) }}</p>
              <p>
                <strong>Seat Left:</strong>
                <span :class="{ 'no-seats': trip.availableSeats === 0 }">
                  {{ trip.availableSeats === 0 ? 'Fully Booked' : trip.availableSeats }}
                </span>
              </p>
              <p><strong>Price:</strong> ${{ trip.price }}</p>
            </div>
          </div>

          <div class="trip-cta">
            <RouterLink :to="`/trips/${trip.id}`" class="btn btn-primary">
              View Details
            </RouterLink>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.booking-home {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}

.find-trip-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.4rem;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  margin-bottom: 1.15rem;
}

.kicker {
  margin: 0 0 0.2rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #2563eb;
}

.card-header h1 {
  margin: 0;
  font-size: 1.45rem;
  color: #0f172a;
}

.helper-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.search-grid {
  display: grid;
  grid-template-columns: 1fr auto 1fr 1fr auto;
  gap: 0.75rem;
  align-items: end;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.input-group label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
}

.input-group input {
  padding: 0.65rem 0.8rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.95rem;
  color: #0f172a;
  background: #ffffff;
}

.input-group input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.14);
}

.swap-button {
  height: 40px;
  width: 40px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
}

.swap-button:hover {
  background: #e2e8f0;
}

.search-actions {
  display: flex;
  gap: 0.5rem;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.65rem 1.05rem;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
}

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn-primary {
  background: #1d4ed8;
  color: #ffffff;
}

.btn-primary:hover:not(:disabled) {
  background: #1e40af;
}

.btn-light {
  background: #ffffff;
  color: #1e293b;
  border-color: #cbd5e1;
}

.btn-light:hover:not(:disabled) {
  background: #f1f5f9;
}

.btn-ghost {
  background: transparent;
  color: #475569;
}

.btn-ghost:hover:not(:disabled) {
  background: #f1f5f9;
  color: #0f172a;
}

.status-panel {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.5rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  color: #334155;
}

.status-error {
  background: #fef2f2;
  border-color: #fecaca;
  color: #991b1b;
}

.results-panel {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.results-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.results-top h2 {
  margin: 0;
  font-size: 1.2rem;
  color: #0f172a;
}

.badge {
  background: #dbeafe;
  color: #1e40af;
  font-size: 0.8rem;
  font-weight: 700;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
}

.trips-stack {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.trip-item-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1.15rem 1.35rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.04);
}

.trip-details {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.route-heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.15rem;
  font-weight: 700;
  color: #0f172a;
}

.route-arrow {
  color: #2563eb;
}

.trip-specs {
  display: flex;
  flex-wrap: wrap;
  gap: 1.25rem;
  font-size: 0.92rem;
  color: #334155;
}

.trip-specs p {
  margin: 0;
}

.no-seats {
  color: #dc2626;
  font-weight: 700;
}

@media (max-width: 860px) {
  .search-grid {
    grid-template-columns: 1fr;
  }

  .swap-button {
    width: 100%;
  }

  .search-actions .btn {
    flex: 1;
  }
}
</style>