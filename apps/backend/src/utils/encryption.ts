import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import config from '../config';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

function getEncryptionKey(): Buffer {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    throw new Error('ENCRYPTION_KEY environment variable is required');
  }
  // If key is hex-encoded, decode it; otherwise hash it to 32 bytes
  if (key.length === 64 && /^[0-9a-fA-F]+$/.test(key)) {
    return Buffer.from(key, 'hex');
  }
  return crypto.createHash('sha256').update(key).digest();
}

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns a base64-encoded string containing IV + ciphertext + auth tag.
 */
export function encrypt(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();

  // IV (16 bytes) + Tag (16 bytes) + Ciphertext
  const combined = Buffer.concat([
    iv,
    tag,
    Buffer.from(encrypted, 'hex'),
  ]);

  return combined.toString('base64');
}

/**
 * Decrypt a base64-encoded encrypted string.
 */
export function decrypt(encryptedBase64: string): string {
  const key = getEncryptionKey();
  const combined = Buffer.from(encryptedBase64, 'base64');

  const iv = combined.subarray(0, IV_LENGTH);
  const tag = combined.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = combined.subarray(IV_LENGTH + TAG_LENGTH);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(ciphertext);
  decrypted = Buffer.concat([decrypted, decipher.final()]);

  return decrypted.toString('utf8');
}

/**
 * Hash password
 */

export function hashPassword(password:string): Promise<string> {
  const SALT_ROUND = 16 
  return bcrypt.hash(password, SALT_ROUND)
}
/**
 * Compare hash password
 */

export function comparePassword(password:string, hashedPassword:string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

/**
 * Hash pin
*/

export function hashPin(pin:string): Promise<string> {
  const SALT_ROUND = 18 
  return bcrypt.hash(pin, SALT_ROUND)
}

/**
 * Compare pin
 */

export function comparePin(pin:string, hashedPin: string): Promise<boolean>{
  return bcrypt.compare(pin, hashedPin)
}


export const encryptToken = (token: string): string => {
  const key = Buffer.from(config.qr_encryption_key, 'hex');

  if (key.length !== 32) {
    throw new Error('QR encryption key must be 32 bytes');
  }

  const iv = crypto.randomBytes(12);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);

  const encrypted = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    iv.toString('hex'),
    authTag.toString('hex'),
    encrypted.toString('hex'),
  ].join(':');
};