import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { User, SavedVehicle } from '../models/User';
import { RefreshToken } from '../models/RefreshToken';
import { BadRequestError, ConflictError, NotFoundError, UnauthorizedError } from '../errors/AppError';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function signAccessToken(user: User): string {
  return jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions['expiresIn'],
  });
}

async function issueRefreshToken(
  userId: number,
  familyId?: string
): Promise<{ raw: string; expiresAt: Date; familyId: string }> {
  const raw = crypto.randomBytes(48).toString('base64url');
  const resolvedFamilyId = familyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000);
  await RefreshToken.create({
    userId,
    familyId: resolvedFamilyId,
    tokenHash: hashToken(raw),
    expiresAt,
  });
  return { raw, expiresAt, familyId: resolvedFamilyId };
}

function serializeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    savedVehicles: user.getVehicles(),
    createdAt: user.createdAt,
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  role: 'driver' | 'owner';
}) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = await User.findOne({ where: { email: normalizedEmail } });
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const hashedPassword = await bcrypt.hash(input.password, 10);
  const user = await User.create({
    name: input.name.trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: input.role,
  });

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken(user.id);

  return {
    token: accessToken,
    refreshToken: refresh.raw,
    refreshExpiresAt: refresh.expiresAt,
    user: serializeUser(user),
  };
}

export async function loginUser(input: { email: string; password: string }) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const user = await User.findOne({ where: { email: normalizedEmail } });
  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const valid = await bcrypt.compare(input.password, user.password);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken(user.id);

  return {
    token: accessToken,
    refreshToken: refresh.raw,
    refreshExpiresAt: refresh.expiresAt,
    user: serializeUser(user),
  };
}

export async function rotateRefreshToken(rawToken: string) {
  if (!rawToken) {
    throw new UnauthorizedError('Refresh token missing');
  }

  const tokenHash = hashToken(rawToken);
  const record = await RefreshToken.findOne({ where: { tokenHash } });
  if (!record) {
    throw new UnauthorizedError('Refresh token is invalid or expired');
  }

  // Token-family reuse detection: replay of an already-revoked token invalidates the entire family
  if (record.revokedAt) {
    await RefreshToken.update(
      { revokedAt: new Date() },
      { where: { familyId: record.familyId, revokedAt: null } }
    );
    logger.warn(
      { userId: record.userId, familyId: record.familyId },
      'Refresh token replay detected — revoked entire token family'
    );
    throw new UnauthorizedError('Refresh token reuse detected. Please sign in again.');
  }

  if (record.expiresAt <= new Date()) {
    throw new UnauthorizedError('Refresh token is invalid or expired');
  }

  const user = await User.findByPk(record.userId);
  if (!user) {
    throw new UnauthorizedError('Account not found');
  }

  // Rotate within the same family: revoke old token and mint successor
  record.revokedAt = new Date();
  await record.save();

  const accessToken = signAccessToken(user);
  const nextRefresh = await issueRefreshToken(user.id, record.familyId);

  return {
    token: accessToken,
    refreshToken: nextRefresh.raw,
    refreshExpiresAt: nextRefresh.expiresAt,
    user: serializeUser(user),
  };
}

export async function revokeRefreshToken(rawToken?: string): Promise<void> {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  await RefreshToken.update(
    { revokedAt: new Date() },
    { where: { tokenHash, revokedAt: null } }
  );
}

export async function getUserProfile(userId: number) {
  const user = await User.findByPk(userId);
  if (!user) throw new NotFoundError('User not found');
  return serializeUser(user);
}

export async function updateUserVehicles(userId: number, vehicles: SavedVehicle[]) {
  const user = await User.findByPk(userId);
  if (!user) throw new NotFoundError('User not found');
  if (!Array.isArray(vehicles)) throw new BadRequestError('Vehicles must be an array');

  user.savedVehicles = JSON.stringify(vehicles);
  await user.save();
  return {
    message: 'Vehicles updated successfully',
    savedVehicles: vehicles,
  };
}
