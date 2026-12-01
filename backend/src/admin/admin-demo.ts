// Llena (o vacía) la muestra del panel de Administración (admin-demo-data.ts) desde la consola del servidor:
//   npm run demo-admin -w backend            → borra la muestra anterior y la crea con fechas de hoy
//   npm run demo-admin -w backend -- --clear → solo la borra
// Usa la base de backend/.env (DATABASE_URL o, si está vacía, PGlite en PGLITE_DATA_DIR) y solo abre una que ya exista
// con el esquema al día, como make-admin. Con la base local, detén antes el servidor (PGlite admite un solo proceso).
// A diferencia de la semilla, sirve para producción: estas cuentas no pueden iniciar sesión (ver admin-demo-data.ts).
import 'dotenv/config';
import { z } from 'zod';

import { parseEnv } from '../config/env-schema';
import { databaseConfig, openExistingDatabase } from '../db/connect';
import { clearAdminDemo, DEMO_EMAIL_DOMAIN, seedAdminDemo } from './admin-demo-data';

const USAGE = 'Uso: npm run demo-admin -w backend [-- --clear]';

async function main() {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== '--clear')) throw new Error(USAGE);
  const clear = args.includes('--clear');
  const env = parseEnv();
  const db = await openExistingDatabase(databaseConfig(env));
  try {
    if (clear) {
      const removed = await clearAdminDemo(db);
      console.log(`Muestra borrada de ${db.description}: ${removed.users} usuarios y ${removed.groups} grupos (con todo lo suyo).`);
      return;
    }
    const c = await seedAdminDemo(db, new Date());
    console.log(
      `Muestra creada en ${db.description}: ${c.users} usuarios (@${DEMO_EMAIL_DOMAIN}), ${c.groups} grupos, ${c.timeBlocks} bloques, ` +
        `${c.proposals} propuestas, ${c.votes} votos, ${c.incidences} incidencias, ${c.expressVotes} votaciones exprés y ${c.aiCalls} llamadas a la IA.`,
    );
    console.log('Para quitarla: npm run demo-admin -w backend -- --clear');
  } finally {
    await db.close();
  }
}

main().catch((error: unknown) => {
  if (error instanceof z.ZodError) console.error(`Revisa backend/.env:\n${z.prettifyError(error)}`);
  else console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
