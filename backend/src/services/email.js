import { getAuth } from 'firebase-admin/auth';
import { getConfig } from '../config/env.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

export async function sendEmail({ to, subject, html, text, replyTo }) {
  const { EMAIL_SERVICE_API_KEY, EMAIL_FROM } = getConfig();
  if (!EMAIL_SERVICE_API_KEY || !EMAIL_FROM) {
    const error = new Error('Email delivery is not configured.');
    error.code = 'email/not-configured';
    throw error;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Authorization: `Bearer ${EMAIL_SERVICE_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [to],
      subject,
      html,
      text,
      ...(replyTo ? { reply_to: replyTo } : {})
    })
  });
  if (!response.ok) {
    const error = new Error(`Email provider rejected the request (${response.status}).`);
    error.code = 'email/provider-error';
    throw error;
  }
  return response.json();
}

async function sendActionEmail(email, action, subject, heading, description) {
  const config = getConfig();
  const link = await action(getAuth(), email, {
    url: `${config.FRONTEND_URL}/sign-in`
  });
  const safeLink = escapeHtml(link);
  return sendEmail({
    to: email,
    subject,
    html: `<h1>${heading}</h1><p>${description}</p><p><a href="${safeLink}">Continue</a></p>`,
    text: `${description}\n\nContinue: ${link}`
  });
}

export function sendPasswordResetEmail(email) {
  return sendActionEmail(
    email,
    (auth, address, settings) => auth.generatePasswordResetLink(address, settings),
    'Reset your ORBIT password',
    'Reset your password',
    'Use the secure link below to choose a new password.'
  );
}

export function sendVerificationEmail(email, displayName = 'there') {
  return sendActionEmail(
    email,
    (auth, address, settings) => auth.generateEmailVerificationLink(address, settings),
    'Verify your ORBIT email',
    `Welcome, ${escapeHtml(displayName)}`,
    'Verify your email address to secure your account.'
  );
}

export async function sendWelcomeEmail(email, displayName = 'there') {
  const config = getConfig();
  const auth = getAuth();
  const settings = { url: `${config.FRONTEND_URL}/sign-in` };
  const [verificationLink, passwordResetLink] = await Promise.all([
    auth.generateEmailVerificationLink(email, settings),
    auth.generatePasswordResetLink(email, settings)
  ]);
  const safeName = escapeHtml(displayName);
  const safeVerificationLink = escapeHtml(verificationLink);
  const safePasswordResetLink = escapeHtml(passwordResetLink);
  return sendEmail({
    to: email,
    subject: 'Welcome to ORBIT',
    html: `<h1>Welcome, ${safeName}</h1><p>Verify your email address and choose a new password using these secure links:</p><p><a href="${safeVerificationLink}">Verify email</a></p><p><a href="${safePasswordResetLink}">Set or reset password</a></p>`,
    text: `Welcome, ${displayName}.\n\nVerify your email: ${verificationLink}\n\nSet or reset your password: ${passwordResetLink}`
  });
}

export function sendEnquiryNotification(enquiry) {
  const { ADMIN_NOTIFICATION_EMAIL } = getConfig();
  if (!ADMIN_NOTIFICATION_EMAIL) {
    const error = new Error('Enquiry notification recipient is not configured.');
    error.code = 'email/no-recipient';
    throw error;
  }
  const name = escapeHtml(enquiry.name);
  const email = escapeHtml(enquiry.email);
  const subject = escapeHtml(enquiry.subject);
  const message = escapeHtml(enquiry.message).replace(/\r?\n/g, '<br>');
  return sendEmail({
    to: ADMIN_NOTIFICATION_EMAIL,
    replyTo: enquiry.email,
    subject: 'New customer enquiry',
    html: `<h1>New customer enquiry</h1><p><strong>Name:</strong> ${name}</p><p><strong>Email:</strong> ${email}</p><p><strong>Subject:</strong> ${subject}</p><p>${message}</p>`,
    text: `New customer enquiry\nName: ${enquiry.name}\nEmail: ${enquiry.email}\nSubject: ${enquiry.subject}\n\n${enquiry.message}`
  });
}
