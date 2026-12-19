import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';

const key = () => {
  const value = process.env.INTEGRATION_ENCRYPTION_KEY;
  if (!value || !/^[a-fA-F0-9]{64}$/.test(value)) {
    throw new Error('INTEGRATION_ENCRYPTION_KEY must be configured as 32 bytes encoded in hex.');
  }
  return Buffer.from(value, 'hex');
};

export function createIntegrationSecret() {
  return `mbp_${randomUUID().replaceAll('-', '')}${randomBytes(24).toString('hex')}`;
}

export function encryptSecret(secret) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return {
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
    ciphertext: encrypted.toString('hex')
  };
}

export function decryptSecret(encrypted) {
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(encrypted.iv, 'hex'));
  decipher.setAuthTag(Buffer.from(encrypted.authTag, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'hex')),
    decipher.final()
  ]).toString('utf8');
}
