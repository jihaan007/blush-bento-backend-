// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Entry point. Starts the HTTP server.
const config = require('./src/config');
const app = require('./src/app');
const mail = require('./src/services/mail.service');
const booking = require('./src/services/booking.service');
app.listen(config.port, () => {
  console.log(`Site:  http://localhost:${config.port}`);
  console.log(`Admin: http://localhost:${config.port}/admin.html`);
  console.log(mail.status());
  booking.startReminderScheduler();
});
