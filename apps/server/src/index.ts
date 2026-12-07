/**
 * Server entry point.
 *
 *   PORT=8787 DATABASE_PATH=./kinor.db KINOR_ADMIN_EMAIL=you@example.com npm start
 *
 * On first start the database is created and seeded. If KINOR_ADMIN_EMAIL and
 * KINOR_ADMIN_PASSWORD are set, that account is created (or promoted) as admin.
 */
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { openDb } from './db.js';
import { buildApp } from './app.js';
import { Store } from './store.js';
import { hashPassword } from './auth.js';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 8787);
const dbPath = process.env.DATABASE_PATH ?? resolve(here, '../kinor.db');
const staticDir = process.env.STATIC_DIR ?? resolve(here, '../../web/dist');

const db = openDb(dbPath);
const app = await buildApp({ db, staticDir, secureCookies: process.env.NODE_ENV === 'production', logger: true });

const adminEmail = process.env.KINOR_ADMIN_EMAIL;
const adminPassword = process.env.KINOR_ADMIN_PASSWORD;
if (adminEmail) {
  const store = new Store(db);
  if (!store.userByEmail(adminEmail)) {
    if (!adminPassword || adminPassword.length < 8) {
      app.log.warn('KINOR_ADMIN_EMAIL is set but KINOR_ADMIN_PASSWORD is missing or shorter than 8 characters; admin not created.');
    } else {
      store.createUser(adminEmail, 'Admin', await hashPassword(adminPassword), 'admin');
      app.log.info(`Admin account created for ${adminEmail}`);
    }
  } else {
    store.setRole(adminEmail, 'admin');
  }
}

await app.listen({ port, host: process.env.HOST ?? '0.0.0.0' });
