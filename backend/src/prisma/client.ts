import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Pool } from 'pg';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from '../../prisma/schema.d.js';

const connectionString = process.env['DATABASE_URL'];
if (!connectionString) {
  throw new Error('DATABASE_URL is missing from environment (.env)');
}

const schemaJsonPath = path.join(process.cwd(), 'prisma', 'schema.json');
const rawContract = JSON.parse(fs.readFileSync(schemaJsonPath, 'utf8')) as unknown;
const contract = contractFromJson<Contract>(rawContract);

export const pgPool = new Pool({ connectionString });

export const db = postgres({
  contract,
  pg: pgPool,
});