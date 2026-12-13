<script setup lang="ts">
import { computed } from 'vue';

interface Props {
  totalSeats: number;
  availableSeats: number;
  selectedSeats: number[];
  pricePerSeat: number;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  toggleSeat: [seatNumber: number];
}>();

const bookedCount = computed(() =>
  Math.max(0, props.totalSeats - props.availableSeats)
);

// Seats 1..totalSeats: mark the first `bookedCount` seats as occupied for M1 mock data
// while still allowing selection among remaining available seats
const seatList = computed(() => {
  return Array.from({ length: props.totalSeats }, (_, idx) => {
    const seatNumber = idx + 1;
    const isBooked = seatNumber <= bookedCount.value;
    const isSelected = props.selectedSeats.includes(seatNumber);
    return {
      seatNumber,
      isBooked,
      isSelected,
    };
  });
});

function handleSelect(seatNumber: number, isBooked: boolean) {
  if (isBooked) return;
  emit('toggleSeat', seatNumber);
}
</script>

<template>
  <div class="seat-map-card">
    <div class="seat-map-header">
      <h3>15-Seater Minivan Layout</h3>
      <div class="legend">
        <span class="legend-item"><i class="dot available" /> Available (${{ pricePerSeat }})</span>
        <span class="legend-item"><i class="dot selected" /> Selected</span>
        <span class="legend-item"><i class="dot booked" /> Booked</span>
      </div>
    </div>

    <div class="cabin-box">
      <div class="front-row">
        <div class="seat-pill driver-seat" aria-disabled="true">Driver</div>
        <div class="seat-pill front-passenger" aria-disabled="true">Front Seat</div>
      </div>

      <div class="passenger-grid">
        <button
          v-for="seat in seatList"
          :key="seat.seatNumber"
          type="button"
          class="seat-btn"
          :class="{
            booked: seat.isBooked,
            selected: seat.isSelected,
          }"
          :disabled="seat.isBooked"
          @click="handleSelect(seat.seatNumber, seat.isBooked)"
        >
          <span>S{{ seat.seatNumber }}</span>
          <small>{{ seat.isBooked ? 'Full' : seat.isSelected ? 'Picked' : `$${pricePerSeat}` }}</small>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.seat-map-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 1rem;
}

.seat-map-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.seat-map-header h3 {
  margin: 0;
  font-size: 1rem;
  color: #0f172a;
}

.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  font-size: 0.85rem;
  color: #475569;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.dot {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  display: inline-block;
}

.dot.available {
  background: #eff6ff;
  border: 1px solid #93c5fd;
}

.dot.selected {
  background: #1d4ed8;
  border: 1px solid #1d4ed8;
}

.dot.booked {
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
}

.cabin-box {
  background: #f8fafc;
  border: 1.5px solid #cbd5e1;
  border-radius: 16px;
  padding: 1rem;
  max-width: 420px;
  margin: 0 auto;
}

.front-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0.5rem;
  padding-bottom: 0.75rem;
  margin-bottom: 0.75rem;
  border-bottom: 1px dashed #cbd5e1;
}

.seat-pill {
  text-align: center;
  padding: 0.45rem;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
}

.driver-seat {
  background: #e2e8f0;
  color: #334155;
}

.front-passenger {
  background: #f1f5f9;
  color: #64748b;
}

.passenger-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.seat-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  padding: 0.55rem 0.35rem;
  border-radius: 8px;
  border: 1px solid #93c5fd;
  background: #eff6ff;
  color: #1e3a8a;
  font-weight: 600;
  cursor: pointer;
  transition: transform 0.12s ease, background-color 0.12s ease;
}

.seat-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  background: #dbeafe;
}

.seat-btn.selected {
  background: #1d4ed8;
  border-color: #1d4ed8;
  color: #ffffff;
}

.seat-btn.booked {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #94a3b8;
  cursor: not-allowed;
}

.seat-btn small {
  font-size: 0.72rem;
  font-weight: 500;
}
</style>