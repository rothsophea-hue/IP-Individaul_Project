import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { DatabaseService } from '../database/database.service';

export class CreateTripInput {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsString()
  @IsNotEmpty()
  origin!: string;

  @IsString()
  @IsNotEmpty()
  destination!: string;

  @IsDateString()
  departureTime!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalSeats?: number;

  @IsNumber()
  @Min(0)
  price!: number;
}

export class UpdateTripInput {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  origin?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  destination?: string;

  @IsOptional()
  @IsDateString()
  departureTime?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  totalSeats?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  availableSeats?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;
}

@Injectable()
export class TripsService {
  constructor(private readonly dbService: DatabaseService) {}

  private get trips() {
    return this.dbService.orm.public.Trip;
  }

  async findAll(filters?: { origin?: string; destination?: string }) {
    const allTrips = await this.trips.all();

    return allTrips.filter((trip) => {
      if (
        filters?.origin &&
        trip.origin.toLowerCase() !== filters.origin.trim().toLowerCase()
      ) {
        return false;
      }
      if (
        filters?.destination &&
        trip.destination.toLowerCase() !== filters.destination.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }

  async findOne(id: string) {
    const trip = await this.trips.where({ id }).first();
    if (!trip) {
      throw new NotFoundException(`Trip with id "${id}" not found`);
    }

    const bookedSeats = await this.dbService.orm.public.BookingPassenger
      .where({ tripId: id })
      .all();

    return {
      ...trip,
      bookedSeats: bookedSeats.map((p) => p.seatNumber).sort((a, b) => a - b),
    };
  }

  async create(input: CreateTripInput) {
    const existing = await this.trips.where({ id: input.id }).first();
    if (existing) {
      throw new ConflictException(`Trip with id "${input.id}" already exists`);
    }

    const totalSeats = input.totalSeats ?? 15;
    if (totalSeats < 1) {
      throw new BadRequestException('totalSeats must be at least 1');
    }
    if (input.price < 0) {
      throw new BadRequestException('price must be non-negative');
    }

    const departureDate = new Date(input.departureTime);
    if (Number.isNaN(departureDate.getTime())) {
      throw new BadRequestException('departureTime must be a valid ISO date string');
    }

    return this.trips.create({
      id: input.id,
      origin: input.origin.trim(),
      destination: input.destination.trim(),
      departureTime: departureDate,
      totalSeats,
      availableSeats: totalSeats,
      price: input.price,
    });
  }

  async update(id: string, input: UpdateTripInput) {
    const existing = await this.findOne(id);

    const nextDeparture =
      input.departureTime !== undefined ? new Date(input.departureTime) : existing.departureTime;
    if (Number.isNaN(nextDeparture.getTime())) {
      throw new BadRequestException('departureTime must be a valid ISO date string');
    }

    const nextTotalSeats = input.totalSeats ?? existing.totalSeats;
    const nextAvailableSeats = input.availableSeats ?? existing.availableSeats;
    const nextPrice = input.price ?? existing.price;

    if (nextTotalSeats < 1 || nextAvailableSeats < 0 || nextAvailableSeats > nextTotalSeats) {
      throw new BadRequestException('Invalid seat count values');
    }
    if (nextPrice < 0) {
      throw new BadRequestException('price must be non-negative');
    }

    return this.trips.where({ id }).update({
      origin: input.origin !== undefined ? input.origin.trim() : existing.origin,
      destination:
        input.destination !== undefined ? input.destination.trim() : existing.destination,
      departureTime: nextDeparture,
      totalSeats: nextTotalSeats,
      availableSeats: nextAvailableSeats,
      price: nextPrice,
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    await this.trips.where({ id }).delete();
    return { deleted: true, id };
  }
}