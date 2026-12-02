import fs from 'node:fs';
import { pool } from '../src/models/db.js';
const sql = fs.readFileSync(new URL('../../database/schema.sql', import.meta.url), 'utf8');
await pool.query(sql); console.log('Esquema aplicado.'); await pool.end();
