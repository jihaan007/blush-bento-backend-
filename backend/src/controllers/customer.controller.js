// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
const svc = require('../services/booking.service');

exports.bookings = async (req, res) => res.json(await svc.customerBookings(req.user));
exports.invoice = async (req, res) => res.json(await svc.customerInvoice(req.user, req.params.id));
exports.cancel = async (req, res) => res.json(await svc.customerCancel(req.user, req.params.id));
