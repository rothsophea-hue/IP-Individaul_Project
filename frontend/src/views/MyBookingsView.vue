<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useTripStore } from '../stores/tripStore';
import type { Booking } from '../types/booking';

const store = useTripStore();
const activeTab = ref<'upcoming' | 'history'>('upcoming');

onMounted(async () => {
  if (store.trips.length === 0) {
    await store.loadTrips();
  }
});

const upcomingBookings = computed<Booking[]>(() =>
  store.bookings.filter((booking) => booking.status === 'CONFIRMED')
);

const historyBookings = computed<Booking[]>(() =>
  store.bookings.filter((booking) => booking.status === 'CANCELLED')
);

const visibleBookings = computed<Booking[]>(() =>
  activeTab.value === 'upcoming' ? upcomingBookings.value : historyBookings.value
);

function getRouteLabel(tripId: string): string {
  const trip = store.getTripById(tripId);
  if (!trip) return `Trip ${tripId}`;
  return `${trip.origin} → ${trip.destination}`;
}

function getDepartureLabel(tripId: string): string {
  const trip = store.getTripById(tripId);
  if (!trip) return '';
  const parsed = new Date(trip.departureTime);
  if (Number.isNaN(parsed.getTime())) return trip.departureTime;
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function handleCancel(bookingId: string) {
  store.cancelBooking(bookingId);
}
</script>

<template>
  <section class="bookings-page">
    <div class="page-head">
      <div>
        <p class="eyebrow">Passenger Reservations</p>
        <h1>My Bookings</h1>
      </div>
      <RouterLink to="/" class="btn-primary">Book Another Trip</RouterLink>
    </div>

    <!-- UPCOMING / HISTORY Tabs -->
    <div class="tabs-bar" role="tablist" aria-label="Booking filter tabs">
      <button
        type="button"
        role="tab"
        class="tab-btn"
        :class="{ active: activeTab === 'upcoming' }"
        :aria-selected="activeTab === 'upcoming'"
        @click="activeTab = 'upcoming'"
      >
        UPCOMING
        <span class="tab-count">{{ upcomingBookings.length }}</span>
      </button>

      <button
        type="button"
        role="tab"
        class="tab-btn"
        :class="{ active: activeTab === 'history' }"
        :aria-selected="activeTab === 'history'"
        @click="activeTab = 'history'"
      >
        HISTORY
        <span class="tab-count">{{ historyBookings.length }}</span>
      </button>
    </div>

    <!-- Empty State -->
    <div v-if="visibleBookings.length === 0" class="empty-card">
      <p v-if="activeTab === 'upcoming'">
        You have no upcoming minivan reservations yet.
      </p>
      <p v-else>
        No cancelled or past bookings in your history.
      </p>
      <RouterLink to="/" class="btn-secondary">Find a Trip</RouterLink>
    </div>

    <!-- Booking Cards -->
    <div v-else class="bookings-list">
      <article
        v-for="booking in visibleBookings"
        :key="booking.id"
        class="ticket-card"
      >
        <div class="ticket-main">
          <div class="ticket-top">
            <div>
              <span class="booking-id">Booking ID: {{ booking.id }}</span>
              <h2 class="route-title">{{ getRouteLabel(booking.tripId) }}</h2>
            </div>

            <span
              class="status-badge"
              :class="booking.status === 'CONFIRMED' ? 'is-confirmed' : 'is-cancelled'"
            >
              {{ booking.status }}
            </span>
          </div>

          <div class="ticket-meta">
            <p v-if="getDepartureLabel(booking.tripId)">
              <strong>Departure:</strong> {{ getDepartureLabel(booking.tripId) }}
            </p>
            <p>
              <strong>Passenger:</strong> {{ booking.passengerName }} ({{ booking.passengerPhone }})
            </p>
            <p>
              <strong>Seats:</strong> {{ booking.seatsBooked }} ·
              <strong>Total:</strong> <span class="fare">${{ booking.totalAmount }}</span>
            </p>
          </div>
        </div>

        <div class="ticket-actions">
          <button
            v-if="booking.status === 'CONFIRMED'"
            type="button"
            class="btn-cancel"
            @click="handleCancel(booking.id)"
          >
            Cancel Reservation
          </button>
        </div>
      </article>
    </div>
  </section>
</template>

<style scoped>
.bookings-page {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.page-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.eyebrow {
  margin: 0 0 0.2rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #2563eb;
}

.page-head h1 {
  margin: 0;
  font-size: 1.55rem;
  color: #0f172a;
}

.tabs-bar {
  display: inline-flex;
  background: #e2e8f0;
  padding: 0.28rem;
  border-radius: 12px;
  gap: 0.25rem;
  align-self: flex-start;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  border: none;
  background: transparent;
  color: #475569;
  font-weight: 700;
  font-size: 0.85rem;
  padding: 0.55rem 1rem;
  border-radius: 9px;
  cursor: pointer;
}

.tab-btn.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.tab-count {
  background: #f1f5f9;
  color: #1e293b;
  font-size: 0.75rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
}

.empty-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 2rem 1.25rem;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.85rem;
  color: #475569;
}

.bookings-list {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.ticket-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-left: 4px solid #2563eb;
  border-radius: 14px;
  padding: 1.2rem 1.35rem;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}

.ticket-main {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  flex: 1 1 320px;
}

.ticket-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.booking-id {
  display: inline-block;
  font-size: 0.78rem;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 0.15rem;
}

.route-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: #0f172a;
}

.status-badge {
  font-size: 0.75rem;
  font-weight: 800;
  letter-spacing: 0.04em;
  padding: 0.28rem 0.65rem;
  border-radius: 999px;
}

.status-badge.is-confirmed {
  background: #dcfce7;
  color: #166534;
}

.status-badge.is-cancelled {
  background: #fee2e2;
  color: #991b1b;
}

.ticket-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  font-size: 0.92rem;
  color: #334155;
}

.ticket-meta p {
  margin: 0;
}

.fare {
  font-weight: 700;
  color: #0f172a;
}

.ticket-actions {
  display: flex;
  align-items: center;
}

.btn-primary,
.btn-secondary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0.62rem 1rem;
  border-radius: 9px;
  font-size: 0.88rem;
  font-weight: 600;
  text-decoration: none;
}

.btn-primary {
  background: #1d4ed8;
  color: #ffffff;
}

.btn-primary:hover {
  background: #1e40af;
}

.btn-secondary {
  background: #f8fafc;
  color: #0f172a;
  border: 1px solid #cbd5e1;
}

.btn-cancel {
  background: #ffffff;
  color: #dc2626;
  border: 1px solid #fca5a5;
  border-radius: 9px;
  padding: 0.58rem 0.95rem;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-cancel:hover {
  background: #fef2f2;
  border-color: #ef4444;
}
</style>