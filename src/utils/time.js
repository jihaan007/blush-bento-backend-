// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Business-local date/time helpers. The server may run in UTC (Docker, cloud hosts) but the business is in India,
// so "today", "tomorrow" and the reminder hour must follow the business timezone, not the server's.
const config = require('../config');
const tz = () => config.timezone;
const ymd = d => new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const today = () => ymd(new Date());
const hourNow = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz(), hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
/** YYYY-MM-DD for `n` days after today (business-local). */
const addDays = n => { const [y, m, d] = today().split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
module.exports = { today, hourNow, addDays };
