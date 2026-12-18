import crypto from 'crypto';
import { env } from '../config/env';
import { BadRequestError } from '../errors/AppError';

export interface GatePassPayload {
  bookingId: number;
  passCode: string;
  lotId: number;
  slotId: number;
  slotNumber: string;
  licensePlate: string;
  startTime: string;
  endTime: string;
  exp: number; // unix epoch seconds
}

function hmacSign(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', env.QR_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function signGatePass(payload: Omit<GatePassPayload, 'exp'>): string {
  // Pass stays scannable up to 4 hours past endTime so overstays can still check out
  const exp = Math.floor(new Date(payload.endTime).getTime() / 1000) + 4 * 60 * 60;
  const full: GatePassPayload = { ...payload, exp };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const signature = hmacSign(encoded);
  return `PKT.${encoded}.${signature}`;
}

export function verifyGatePassToken(token: string): GatePassPayload {
  if (!token || typeof token !== 'string') {
    throw new BadRequestError('QR pass token is required');
  }

  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'PKT') {
    throw new BadRequestError('Malformed QR pass token');
  }

  const [, encoded, providedSig] = parts;
  const expectedSig = hmacSign(encoded);

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    throw new BadRequestError('Invalid QR pass signature');
  }

  let parsed: GatePassPayload;
  try {
    parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    throw new BadRequestError('Corrupted QR pass payload');
  }

  if (!parsed.bookingId || !parsed.lotId || !parsed.exp) {
    throw new BadRequestError('Incomplete QR pass payload');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec > parsed.exp) {
    throw new BadRequestError('QR pass token has expired');
  }

  return parsed;
}

export function generatePassCode(bookingId: number): string {
  const year = new Date().getUTCFullYear();
  const suffix = String(bookingId).padStart(4, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `PKT-${year}-${suffix}-${rand}`;
}
