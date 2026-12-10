// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Entry point. Starts the HTTP server.
const config = require('./src/config');
const db = require('./src/db');
const app = require('./src/app');
const mail = require('./src/services/mail.service');
const booking = require('./src/services/booking.service');

(async () => {
  try {
    await db.init();
  } catch (err) {
    console.error('Database initialization warning:', err.message);
  }
  app.listen(config.port, () => {
    console.log(`Site:  http://localhost:${config.port}`);
    console.log(`Admin: http://localhost:${config.port}/admin.html`);
    console.log(`DB:    ${config.supabase.enabled ? 'Supabase (PostgreSQL + Auth)' : 'Local JSON file'}`);
    console.log(mail.status());
    booking.startReminderScheduler();
  });
})();
