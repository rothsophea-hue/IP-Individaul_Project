import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CreateTripInput,
  TripsService,
  UpdateTripInput,
} from './trips.service';

@Controller('trips')
export class TripsController {
  constructor(private readonly tripsService: TripsService) {}

  @Get()
  findAll(
    @Query('origin') origin?: string,
    @Query('destination') destination?: string,
  ) {
    return this.tripsService.findAll({ origin, destination });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tripsService.findOne(id);
  }

  @Post()
  create(@Body() body: CreateTripInput) {
    return this.tripsService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateTripInput) {
    return this.tripsService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.tripsService.remove(id);
  }
}