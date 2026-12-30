import test from 'node:test';
import assert from 'node:assert/strict';
import { getConfig } from '../src/config/env.js';

function withEnvironment(values, callback) {
  const previous = new Map(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return callback();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('Firebase Admin credentials must be supplied as a complete pair', () => {
  withEnvironment({
    FIREBASE_CLIENT_EMAIL: 'admin@example.com',
    FIREBASE_PRIVATE_KEY: undefined
  }, () => {
    assert.throws(getConfig, /must be configured together/);
  });
});

test('email provider key and sender must be configured together', () => {
  withEnvironment({
    EMAIL_SERVICE_API_KEY: 'test-key',
    EMAIL_FROM: ''
  }, () => {
    assert.throws(getConfig, /EMAIL_SERVICE_API_KEY and EMAIL_FROM must be configured together/);
  });
});

test('notification recipient is trimmed and must be a valid email address', () => {
  withEnvironment({
    ADMIN_NOTIFICATION_EMAIL: ' enquiries@example.com '
  }, () => {
    assert.equal(getConfig().ADMIN_NOTIFICATION_EMAIL, 'enquiries@example.com');
  });

  withEnvironment({
    ADMIN_NOTIFICATION_EMAIL: 'not-an-email'
  }, () => {
    assert.throws(getConfig, /ADMIN_NOTIFICATION_EMAIL/);
  });
});

test('enquiry business origin map accepts a canonical HTTP(S) origin and business ID', () => {
  withEnvironment({
    ENQUIRY_BUSINESS_ORIGIN_MAP: JSON.stringify({
      'https://cleophusprofile.web.app': 'registered-profile-business-id'
    })
  }, () => {
    assert.deepEqual(getConfig().ENQUIRY_BUSINESS_ORIGIN_MAP, {
      'https://cleophusprofile.web.app': 'registered-profile-business-id'
    });
  });
});

test('enquiry business origin map rejects malformed JSON, non-origin URLs, and invalid IDs', () => {
  for (const value of [
    '{invalid json',
    JSON.stringify({ 'https://cleophusprofile.web.app/path': 'business-id' }),
    JSON.stringify({ 'javascript:alert(1)': 'business-id' }),
    JSON.stringify({ 'https://cleophusprofile.web.app': '' }),
    JSON.stringify({ 'https://cleophusprofile.web.app': 'invalid/business-id' })
  ]) {
    withEnvironment({ ENQUIRY_BUSINESS_ORIGIN_MAP: value }, () => {
      assert.throws(getConfig, /ENQUIRY_BUSINESS_ORIGIN_MAP/);
    });
  }
});
