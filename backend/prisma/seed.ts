import * as crypto from 'node:crypto';
import { db } from './db';

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function seed() {
  const existingAdmin = await db.orm.public.User.where({ contact: 'admin@kampotvan.kh' }).first();
  if (!existingAdmin) {
    await db.orm.public.User.create({
      name: 'Operator Admin',
      contact: 'admin@kampotvan.kh',
      passwordHash: hashPassword('admin123'),
      role: 'ADMIN',
    });
  }

  const existingPassenger = await db.orm.public.User.where({ contact: '012345678' }).first();
  const passenger =
    existingPassenger ??
    (await db.orm.public.User.create({
      name: 'Sokha Chan',
      contact: '012345678',
      passwordHash: hashPassword('pass123'),
      role: 'PASSENGER',
    }));

  const tripId = 'trip-kpt-pp-0800';
  const existingTrip = await db.orm.public.Trip.where({ id: tripId }).first();
  if (!existingTrip) {
    await db.orm.public.Trip.create({
      id: tripId,
      origin: 'Kampot',
      destination: 'Phnom Penh',
      departureTime: new Date('2026-12-20T01:00:00.000Z'),
      totalSeats: 15,
      availableSeats: 13,
      price: 10,
    });
  }

  const secondTripId = 'trip-pp-kpt-1400';
  const existingSecondTrip = await db.orm.public.Trip.where({ id: secondTripId }).first();
  if (!existingSecondTrip) {
    await db.orm.public.Trip.create({
      id: secondTripId,
      origin: 'Phnom Penh',
      destination: 'Kampot',
      departureTime: new Date('2026-12-20T07:00:00.000Z'),
      totalSeats: 15,
      availableSeats: 15,
      price: 10,
    });
  }

  const existingBooking = await db.orm.public.Booking.where({ bookingCode: 'BK-SEED01' }).first();
  if (!existingBooking) {
    const booking = await db.orm.public.Booking.create({
      bookingCode: 'BK-SEED01',
      tripId,
      userId: passenger.id,
      totalAmount: 20,
      paymentMethod: 'ABA_KHQR',
      paymentReceiptUrl: '/uploads/sample-receipt.png',
      paymentStatus: 'VERIFIED',
    });

    await db.orm.public.BookingPassenger.create({
      bookingId: booking.id,
      tripId,
      seatNumber: 1,
      fullName: 'Sokha Chan',
      phoneNumber: '012345678',
    });

    await db.orm.public.BookingPassenger.create({
      bookingId: booking.id,
      tripId,
      seatNumber: 2,
      fullName: 'Dara Kim',
      phoneNumber: '098765432',
    });
  }

  console.log('Seed completed for minivan_m2');
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});