// npm run admin -- correo@dominio.pe ClaveSegura123 "Nombre"
import bcrypt from 'bcryptjs';
import { pool } from '../src/models/db.js';
const [correo, clave, nombre = 'Administrador'] = process.argv.slice(2);
if (!correo || !clave) { console.error('Uso: npm run admin -- correo clave [nombre]'); process.exit(1); }
await pool.query(`INSERT INTO usuarios (nombre, correo, contrasena_hash, rol, plan, correo_verificado, consentimiento_en) VALUES ($1,$2,$3,'admin','premium',TRUE,NOW())
  ON CONFLICT (correo) DO UPDATE SET rol = 'admin', contrasena_hash = EXCLUDED.contrasena_hash`, [nombre, correo.toLowerCase(), await bcrypt.hash(clave, 10)]);
console.log('Administrador listo:', correo); await pool.end();
