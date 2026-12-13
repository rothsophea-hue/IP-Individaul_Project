import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { BookingsModule } from './bookings/bookings.module';
import { DatabaseModule } from './database/database.module';
import { TripsModule } from './trips/trips.module';

@Module({
  imports: [DatabaseModule, TripsModule, BookingsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}