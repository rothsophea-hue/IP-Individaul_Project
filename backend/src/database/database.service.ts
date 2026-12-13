import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { db, pgPool } from '../prisma/client';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly db = db;
  readonly orm = db.orm;

  async onModuleDestroy() {
    await pgPool.end();
  }
}