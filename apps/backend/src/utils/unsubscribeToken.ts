import crypto from 'crypto';
import mongoose from 'mongoose';

interface UnsubscribeTokenPayload {
  email: string;
  eventId: string;
  communicationId?: string;
  scope: 'EVENT';
  exp: number;
}

const getSecret = (): string => {
  const secret = process.env.UNSUBSCRIBE_SECRET;

  if (!secret) {
    throw new Error('UNSUBSCRIBE_SECRET is not configured');
  }

  return secret;
};

export function createUnsubscribeToken(
  data: Omit<UnsubscribeTokenPayload, 'exp'>,
): string {
  const payload: UnsubscribeTokenPayload = {
    ...data,
    email: data.email.trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
  };

  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString(
    'base64url',
  );

  const signature = crypto
    .createHmac('sha256', getSecret())
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

export function verifyUnsubscribeToken(
  token: string,
): UnsubscribeTokenPayload | null {
  try {
    const [encodedPayload, signature] = token.split('.');

    if (!encodedPayload || !signature) return null;

    const expectedSignature = crypto
      .createHmac('sha256', getSecret())
      .update(encodedPayload)
      .digest();

    const receivedSignature = Buffer.from(signature, 'base64url');

    if (
      receivedSignature.length !== expectedSignature.length ||
      !crypto.timingSafeEqual(receivedSignature, expectedSignature)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8'),
    ) as UnsubscribeTokenPayload;

    if (
      !payload.email ||
      !payload.eventId ||
      payload.scope !== 'EVENT' ||
      !mongoose.Types.ObjectId.isValid(payload.eventId) ||
      (payload.communicationId &&
        !mongoose.Types.ObjectId.isValid(payload.communicationId)) ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}