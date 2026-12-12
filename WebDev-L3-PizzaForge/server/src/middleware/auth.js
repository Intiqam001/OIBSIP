import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError, asyncHandler } from '../utils/helpers.js';

export const signToken = (user) =>
  jwt.sign({ id: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: user.role === 'admin' ? '12h' : '7d',
  });

/** Verifies "Authorization: Bearer <JWT>" and loads the user. */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError(401, 'Please log in to continue.');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'Your session has expired. Please log in again.');
  }
  const user = await User.findById(payload.id);
  if (!user || !user.isActive) throw new AppError(401, 'Account not found or disabled.');
  req.user = user;
  next();
});

export const requireAdmin = [
  requireAuth,
  (req, _res, next) => (req.user.role === 'admin' ? next() : next(new AppError(403, 'Admin access only.'))),
];

export const requireCustomer = [
  requireAuth,
  (req, _res, next) => {
    if (req.user.role !== 'user') return next(new AppError(403, 'Please use a customer account to order.'));
    if (!req.user.isVerified) return next(new AppError(403, 'Please verify your email first.'));
    next();
  },
];
