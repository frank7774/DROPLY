// Importa productos reales con descuento.   npm run descubrir [-- --probe] [-- --min=20] [-- --tienda=Oechsle]
import { TIENDAS_REALES, TERMINOS } from '../src/config/tiendas.js';
import { importarDescuentos, probarTienda } from '../src/workers/importador.js';
import { htmlBuscar } from '../src/workers/html.js';
import { pool } from '../src/models/db.js';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')).map(([k, v]) => [k, v ?? true]));
const tiendas = TIENDAS_REALES.filter(t => !args.tienda || t.nombre.toLowerCase() === String(args.tienda).toLowerCase());
for (const t of tiendas) {
  const buscar = t.adaptador === 'html' ? htmlBuscar : undefined;
  if (args.probe) { const r = await probarTienda(t, buscar); console.log(`• ${t.nombre}: ${r.ok ? `OK · ${r.productos} productos · ej. ${r.ejemplo}` : `NO · ${r.error}`}`); continue; }
  console.log(`• ${t.nombre}`); const r = await importarDescuentos(t, { buscar, terminos: TERMINOS, minDescuento: Number(args.min || 20), log: console.log });
  console.log(`  → ${r.importados} productos con descuento importados`);
}
await pool.end();
