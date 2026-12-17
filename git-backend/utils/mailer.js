const nodemailer = require('nodemailer');

let transporter = null;
let lastConfigKey = '';

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) return null;

  const configKey = `${host}:${port}:${secure}:${user}`;
  if (!transporter || lastConfigKey !== configKey) {
    transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
    lastConfigKey = configKey;
  }
  return transporter;
}

const esc = (s = '') =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function formatTypeLabel(enq) {
  if (enq.type === 'quote') return 'Shipment / Logistics Quote Request';
  if (enq.service && String(enq.message || '').includes('EXIM Consultancy')) {
    return 'EXIM Consultancy & Advisory Request';
  }
  return 'General Client Enquiry';
}

function buildRows(enq) {
  return [
    ['Client Name', enq.name],
    ['Company', enq.company],
    ['Email Address', enq.email],
    ['Phone / Mobile', enq.phone],
    ['Service / Practice', enq.service],
    ['Transit Mode', enq.mode],
    ['Origin', enq.origin],
    ['Destination', enq.destination],
    ['Cargo Details', enq.cargo],
    ['Message / Notes', enq.message],
  ].filter(([, v]) => v);
}

function renderEmailShell({ badge, heading, intro, rows, reference, ctaHref, ctaLabel, footerNote }) {
  const tableRows = rows
    .map(
      ([label, value], i) => `
      <tr style="background:${i % 2 === 0 ? '#ffffff' : '#f8fafc'};">
        <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;width:36%;font-size:13px;font-weight:700;color:#475569;vertical-align:top;">${esc(label)}</td>
        <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;line-height:1.5;vertical-align:top;white-space:pre-line;">${esc(value)}</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:10px;overflow:hidden;border:1px solid #dbe2ee;">
          <!-- Brand Header -->
          <tr>
            <td style="background-color:#0b2447;padding:26px 30px;border-bottom:4px solid #e6b04b;">
              <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#e6b04b;margin-bottom:6px;">
                Licensed Customs Broker &bull; Chennai
              </div>
              <div style="font-size:21px;font-weight:800;color:#ffffff;letter-spacing:0.3px;">
                SASS LOGISTICS PRIVATE LIMITED
              </div>
            </td>
          </tr>

          <!-- Intro & Reference -->
          <tr>
            <td style="padding:28px 30px 18px;">
              <div style="display:inline-block;background:#eaf1fb;color:#174e9f;border:1px solid #bfdbfe;border-radius:5px;padding:4px 10px;font-size:11px;font-weight:700;letter-spacing:0.8px;text-transform:uppercase;margin-bottom:12px;">
                ${esc(badge)}
              </div>
              <h1 style="margin:0 0 10px;font-size:20px;line-height:1.3;color:#0b2447;font-weight:700;">
                ${esc(heading)}
              </h1>
              <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">
                ${esc(intro)}
              </p>
              ${
                reference
                  ? `<div style="margin-top:16px;padding:10px 14px;background:#f8fafc;border-left:4px solid #1b5fc1;border-radius:4px;font-size:13px;color:#334155;">
                      <strong>Reference ID:</strong> <span style="font-family:monospace;color:#0b2447;font-weight:700;">${esc(reference)}</span>
                    </div>`
                  : ''
              }
            </td>
          </tr>

          <!-- Details Table -->
          <tr>
            <td style="padding:4px 30px 24px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #dbe2ee;border-radius:8px;overflow:hidden;border-collapse:collapse;">
                ${tableRows}
              </table>
            </td>
          </tr>

          ${
            ctaHref && ctaLabel
              ? `<tr>
                  <td style="padding:0 30px 26px;">
                    <a href="${esc(ctaHref)}" style="display:inline-block;background:#1b5fc1;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:11px 22px;border-radius:7px;">
                      ${esc(ctaLabel)}
                    </a>
                  </td>
                </tr>`
              : ''
          }

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;padding:20px 30px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.6;color:#64748b;">
              <div style="font-weight:700;color:#0b2447;margin-bottom:4px;">SASS Logistics Private Limited</div>
              <div>No. 4, Gopal Chetty Street, Tondiarpet / Fort St. George, Chennai, Tamil Nadu 600001 &bull; +91 99400 94521 &bull; bala@shirdilog.com</div>
              <div style="margin-top:8px;color:#94a3b8;">${esc(footerNote)}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

exports.notifyEnquiry = async (enq) => {
  const t = getTransporter();
  if (!t) {
    console.warn('SMTP not configured (missing SMTP_HOST, SMTP_USER, or SMTP_PASS). Email skipped.');
    return { sent: false, reason: 'smtp_not_configured' };
  }

  const fromAddress = process.env.EMAIL_FROM || process.env.MAIL_FROM || process.env.SMTP_USER;
  const deskRecipient = process.env.NOTIFY_EMAIL || process.env.SMTP_USER;
  const typeLabel = formatTypeLabel(enq);
  const rows = buildRows(enq);
  const submittedAt = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  // 1. Send formatted notification to SASS Logistics Desk
  if (deskRecipient) {
    await t.sendMail({
      from: fromAddress,
      to: deskRecipient,
      replyTo: enq.email,
      subject: `[SASS Logistics] ${typeLabel} — ${enq.name}${enq.company ? ` (${enq.company})` : ''}`,
      html: renderEmailShell({
        badge: typeLabel,
        heading: `New ${enq.type === 'quote' ? 'Quote Request' : 'Enquiry'} Received`,
        intro: `Submitted via the SASS Logistics website on ${submittedAt} IST. Reply directly to this email to respond to ${enq.name}.`,
        rows,
        reference: enq.reference,
        ctaHref: `mailto:${enq.email}?subject=${encodeURIComponent(`Re: ${typeLabel} (${enq.reference || 'SASS Logistics'})`)}`,
        ctaLabel: `Reply to ${enq.name}`,
        footerNote: 'Automated desk notification from SASS Logistics website.',
      }),
    });
  }

  // 2. Send professional confirmation email to the customer
  if (enq.email) {
    await t.sendMail({
      from: fromAddress,
      to: enq.email,
      replyTo: deskRecipient || fromAddress,
      subject: `We received your enquiry — SASS Logistics Private Limited (${enq.reference || 'Confirmation'})`,
      html: renderEmailShell({
        badge: 'Enquiry Confirmation',
        heading: `Thank you, ${enq.name}.`,
        intro:
          'We have received your submission at the SASS Logistics Desk. Our licensed customs and EXIM team is reviewing your details and will respond within 2 business hours.',
        rows,
        reference: enq.reference,
        ctaHref: 'tel:+919940094521',
        ctaLabel: 'Call Desk: +91 99400 94521',
        footerNote: 'For urgent port clearance or statutory deadlines, please call our direct line immediately.',
      }),
    });
  }

  return { sent: true };
};
