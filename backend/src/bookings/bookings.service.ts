import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';
import { DatabaseService } from '../database/database.service';

export class PassengerInput {
  @IsInt()
  @Min(1)
  seatNumber!: number;

  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @IsNotEmpty()
  phoneNumber!: string;
}

export class CreateBookingInput {
  @IsString()
  @IsNotEmpty()
  tripId!: string;

  @IsOptional()
  @IsInt()
  userId?: number | null;

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsString()
  @IsNotEmpty()
  paymentReceiptUrl!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PassengerInput)
  passengers!: PassengerInput[];
}

export class UpdatePaymentStatusInput {
  @IsString()
  @IsIn(['PENDING_VERIFICATION', 'VERIFIED', 'REJECTED'])
  paymentStatus!: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
}

const VALID_PAYMENT_STATUSES = new Set([
  'PENDING_VERIFICATION',
  'VERIFIED',
  'REJECTED',
]);

@Injectable()
export class BookingsService {
  constructor(private readonly dbService: DatabaseService) {}

  private get bookings() {
    return this.dbService.orm.public.Booking;
  }

  private get passengers() {
    return this.dbService.orm.public.BookingPassenger;
  }

  private get trips() {
    return this.dbService.orm.public.Trip;
  }

  async findAll(tripId?: string) {
    const allBookings = tripId
      ? await this.bookings.where({ tripId }).all()
      : await this.bookings.all();

    const allPassengers = await this.passengers.all();

    return allBookings.map((booking) => ({
      ...booking,
      passengers: allPassengers.filter((p) => p.bookingId === booking.id),
    }));
  }

  async findOne(id: number) {
    if (!Number.isInteger(id) || id <= 0) {
      throw new BadRequestException('Booking id must be a positive integer');
    }

    const booking = await this.bookings.where({ id }).first();
    if (!booking) {
      throw new NotFoundException(`Booking with id ${id} not found`);
    }

    const bookingPassengers = await this.passengers.where({ bookingId: id }).all();
    return {
      ...booking,
      passengers: bookingPassengers,
    };
  }

  async create(input: CreateBookingInput) {
    if (!Array.isArray(input.passengers) || input.passengers.length === 0) {
      throw new BadRequestException('At least one passenger is required');
    }
    if (!input.paymentReceiptUrl || !input.paymentReceiptUrl.trim()) {
      throw new BadRequestException('paymentReceiptUrl is required');
    }

    const trip = await this.trips.where({ id: input.tripId }).first();
    if (!trip) {
      throw new NotFoundException(`Trip "${input.tripId}" not found`);
    }

    const requestedSeats = input.passengers.map((p) => p.seatNumber);
    const uniqueRequestedSeats = new Set(requestedSeats);
    if (uniqueRequestedSeats.size !== requestedSeats.length) {
      throw new BadRequestException('Duplicate seat numbers in the same booking request');
    }

    for (const seat of requestedSeats) {
      if (!Number.isInteger(seat) || seat < 1 || seat > trip.totalSeats) {
        throw new BadRequestException(
          `Seat ${seat} is out of range (1..${trip.totalSeats})`,
        );
      }
    }

    if (input.passengers.length > trip.availableSeats) {
      throw new BadRequestException(
        `Only ${trip.availableSeats} seat(s) available on trip "${trip.id}"`,
      );
    }

    const existingTripPassengers = await this.passengers
      .where({ tripId: trip.id })
      .all();
    const takenSeats = new Set(existingTripPassengers.map((p) => p.seatNumber));
    const conflictSeat = requestedSeats.find((seat) => takenSeats.has(seat));
    if (conflictSeat !== undefined) {
      throw new ConflictException(
        `Seat ${conflictSeat} is already booked on trip "${trip.id}"`,
      );
    }

    const totalAmount = Number((trip.price * input.passengers.length).toFixed(2));
    const bookingCode = `BK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const createdBooking = await this.bookings.create({
      bookingCode,
      tripId: trip.id,
      userId: input.userId ?? null,
      totalAmount,
      paymentMethod: input.paymentMethod?.trim() || 'ABA_KHQR',
      paymentReceiptUrl: input.paymentReceiptUrl.trim(),
      paymentStatus: 'PENDING_VERIFICATION',
    });

    const createdPassengers = [];
    for (const pax of input.passengers) {
      const createdPax = await this.passengers.create({
        bookingId: createdBooking.id,
        tripId: trip.id,
        seatNumber: pax.seatNumber,
        fullName: pax.fullName.trim(),
        phoneNumber: pax.phoneNumber.trim(),
      });
      createdPassengers.push(createdPax);
    }

    const updatedAvailableSeats = Math.max(
      0,
      trip.availableSeats - input.passengers.length,
    );
    await this.trips.where({ id: trip.id }).update({
      availableSeats: updatedAvailableSeats,
    });

    return {
      ...createdBooking,
      passengers: createdPassengers,
    };
  }

  async updatePaymentStatus(id: number, input: UpdatePaymentStatusInput) {
    const existing = await this.findOne(id);
    if (!VALID_PAYMENT_STATUSES.has(input.paymentStatus)) {
      throw new BadRequestException(
        'paymentStatus must be PENDING_VERIFICATION, VERIFIED, or REJECTED',
      );
    }

    const updated = await this.bookings.where({ id }).update({
      paymentStatus: input.paymentStatus,
    });

    return {
      ...updated,
      passengers: existing.passengers,
    };
  }

  async remove(id: number) {
    const existing = await this.findOne(id);
    const trip = await this.trips.where({ id: existing.tripId }).first();

    await this.passengers.where({ bookingId: id }).delete();
    await this.bookings.where({ id }).delete();

    if (trip) {
      const restoredSeats = Math.min(
        trip.totalSeats,
        trip.availableSeats + existing.passengers.length,
      );
      await this.trips.where({ id: trip.id }).update({
        availableSeats: restoredSeats,
      });
    }

    return { deleted: true, id };
  }
}