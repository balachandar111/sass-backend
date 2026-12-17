const express = require('express');
const rateLimit = require('express-rate-limit');
const { notifyEnquiry } = require('../utils/mailer');

const router = express.Router();
const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many submissions. Please try again later.' },
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FIELDS = ['name', 'email', 'phone', 'company', 'service', 'mode', 'origin', 'destination', 'cargo', 'message'];

// Public: submit a quote request / contact / EXIM consultancy enquiry
router.post('/', submitLimiter, async (req, res) => {
  const body = req.body || {};
  if (body.website) return res.status(201).json({ ok: true }); // honeypot - silently drop bots

  const data = {};
  FIELDS.forEach((f) => {
    if (typeof body[f] === 'string') data[f] = body[f].trim();
  });
  data.type = body.type === 'quote' ? 'quote' : 'contact';

  const errors = {};
  if (!data.name || data.name.length < 2) errors.name = 'Please enter your name';
  if (!data.email || !EMAIL_RE.test(data.email)) errors.email = 'Please enter a valid email address';
  if (data.phone && !/^[0-9+()\-\s]{7,20}$/.test(data.phone)) errors.phone = 'Please enter a valid phone number';
  if (data.type === 'contact' && (!data.message || data.message.length < 5)) errors.message = 'Please tell us how we can help';
  if (data.type === 'quote' && !data.service) errors.service = 'Please choose a service';
  if (Object.keys(errors).length) return res.status(422).json({ message: 'Please fix the highlighted fields', errors });

  try {
    const reference = `SASS-${Date.now().toString(36).toUpperCase()}`;
    const mailResult = await notifyEnquiry({ ...data, reference });
    res.status(201).json({ ok: true, reference, emailed: !!mailResult?.sent });
  } catch (e) {
    console.error('Enquiry submission error:', e.message);
    res.status(500).json({ message: 'Could not send your enquiry right now. Please call us directly on +91 99400 94521.' });
  }
});

module.exports = router;
