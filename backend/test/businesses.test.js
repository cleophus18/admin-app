import test from 'node:test';
import assert from 'node:assert/strict';
import { createBusinessSchema } from '../src/routes/businesses.js';

function businessInput(urlField, value) {
  const input = {
    name: 'Example Business',
    admin: {
      email: 'admin@example.com',
      displayName: 'Business Admin',
      temporaryPassword: 'a-strong-temporary-password'
    }
  };

  if (urlField === 'websiteUrl') {
    input.websiteUrl = value;
  } else {
    input.branding = { logoUrl: value };
  }
  return input;
}

for (const urlField of ['websiteUrl', 'logoUrl']) {
  test(`business creation accepts an empty ${urlField}`, () => {
    const result = createBusinessSchema.safeParse(businessInput(urlField, ''));
    assert.equal(result.success, true);
    if (result.success && urlField === 'websiteUrl') {
      assert.equal(result.data.websiteUrl, undefined);
    } else if (result.success) {
      assert.equal(result.data.branding.logoUrl, '');
    }
  });

  for (const value of ['https://example.com', 'http://example.com']) {
    test(`business creation accepts ${value} for ${urlField}`, () => {
      assert.equal(createBusinessSchema.safeParse(businessInput(urlField, value)).success, true);
    });
  }

  for (const value of ['not-a-url', 'javascript:alert(1)']) {
    test(`business creation rejects ${value} for ${urlField}`, () => {
      assert.equal(createBusinessSchema.safeParse(businessInput(urlField, value)).success, false);
    });
  }
}
