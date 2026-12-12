import { Router } from 'express';
import { User } from '../models/User.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { rateLimit } from '../middleware/errors.js';
import { AppError, asyncHandler, createToken, hashToken, EMAIL_RE, validatePassword } from '../utils/helpers.js';
import { sendMail } from '../services/mailer.js';
import { verifyEmailTemplate, resetPasswordTemplate } from '../services/emailTemplates.js';
import { getSettings } from '../services/settings.js';
import { env } from '../config/env.js';

const router = Router();
const limiter = rateLimit({ max: 30 });

async function sendVerification(user) {
  const { token, hash } = createToken();
  user.verifyTokenHash = hash;
  user.verifyTokenExpires = new Date(Date.now() + 24 * 3600 * 1000);
  await user.save();
  await sendMail({
    to: user.email,
    subject: 'Confirm your PizzaForge account',
    html: verifyEmailTemplate(user.name, `${env.clientUrl}/verify-email?token=${token}`),
    type: 'verify',
  });
}

const inboxHint = async () => ((await getSettings()).email.mode === 'local' && !env.isProd ? '/dev/inbox' : null);

// ── Register ───────────────────────────────────────────────
router.post(
  '/register',
  limiter,
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = req.body.password;
    const phone = String(req.body.phone || '').trim();

    if (name.length < 2) throw new AppError(400, 'Please enter your full name.');
    if (!EMAIL_RE.test(email)) throw new AppError(400, 'Please enter a valid email address.');
    const pwError = validatePassword(password);
    if (pwError) throw new AppError(400, pwError);
    if (await User.exists({ email })) throw new AppError(409, 'An account with this email already exists.');

    const user = await User.create({ name, email, password, phone, role: 'user' });
    await sendVerification(user);

    res.status(201).json({
      message: 'Account created! We sent a verification link to your email.',
      email,
      inbox: await inboxHint(),
    });
  })
);

// ── Verify email ───────────────────────────────────────────
router.post(
  '/verify-email',
  limiter,
  asyncHandler(async (req, res) => {
    const token = String(req.body.token || '');
    if (!token) throw new AppError(400, 'Verification token is missing.');
    const user = await User.findOne({ verifyTokenHash: hashToken(token), verifyTokenExpires: { $gt: new Date() } });
    if (!user) throw new AppError(400, 'This verification link is invalid or has expired.');
    user.isVerified = true;
    user.verifyTokenHash = undefined;
    user.verifyTokenExpires = undefined;
    user.lastLoginAt = new Date();
    await user.save();
    res.json({ message: 'Email verified! Welcome to PizzaForge.', token: signToken(user), user: user.toSafeJSON() });
  })
);

router.post(
  '/resend-verification',
  limiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email, role: 'user' });
    if (user && !user.isVerified) await sendVerification(user);
    res.json({ message: 'If this account exists and is not verified yet, a new link has been sent.', inbox: await inboxHint() });
  })
);

// ── Login (customers) ──────────────────────────────────────
router.post(
  '/login',
  limiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) throw new AppError(400, 'Please enter your email and password.');

    const user = await User.findOne({ email, role: 'user' }).select('+password');
    // Same message for wrong email or wrong password (don't reveal which one)
    if (!user || !(await user.comparePassword(password))) throw new AppError(401, 'Invalid email or password.');
    if (!user.isActive) throw new AppError(403, 'This account has been disabled.');
    if (!user.isVerified) {
      throw new AppError(403, 'Please verify your email before logging in.', { code: 'EMAIL_NOT_VERIFIED', inbox: await inboxHint() });
    }
    user.lastLoginAt = new Date();
    await user.save();
    res.json({ token: signToken(user), user: user.toSafeJSON() });
  })
);

// ── Forgot / reset password ────────────────────────────────
router.post(
  '/forgot-password',
  limiter,
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) throw new AppError(400, 'Please enter a valid email address.');
    const user = await User.findOne({ email, role: 'user' });
    if (user) {
      const { token, hash } = createToken();
      user.resetTokenHash = hash;
      user.resetTokenExpires = new Date(Date.now() + 3600 * 1000);
      await user.save();
      await sendMail({
        to: user.email,
        subject: 'Reset your PizzaForge password',
        html: resetPasswordTemplate(user.name, `${env.clientUrl}/reset-password?token=${token}`),
        type: 'reset',
      });
    }
    res.json({ message: 'If an account exists for this email, a reset link has been sent.', inbox: await inboxHint() });
  })
);

router.post(
  '/reset-password',
  limiter,
  asyncHandler(async (req, res) => {
    const token = String(req.body.token || '');
    const pwError = validatePassword(req.body.password);
    if (pwError) throw new AppError(400, pwError);
    const user = await User.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } });
    if (!user) throw new AppError(400, 'This reset link is invalid or has expired.');
    user.password = req.body.password;
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    user.isVerified = true; // they proved they own the inbox
    await user.save();
    res.json({ message: 'Password updated. You can log in now.' });
  })
);

// ── Profile ────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user.toSafeJSON() }));

router.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { name, phone, address } = req.body;
    if (name !== undefined) {
      if (String(name).trim().length < 2) throw new AppError(400, 'Name is too short.');
      req.user.name = String(name).trim();
    }
    if (phone !== undefined) req.user.phone = String(phone).trim();
    if (address !== undefined) req.user.address = String(address).trim();
    await req.user.save();
    res.json({ user: req.user.toSafeJSON(), message: 'Profile saved.' });
  })
);

router.post(
  '/change-password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.comparePassword(String(req.body.currentPassword || '')))) {
      throw new AppError(400, 'Current password is incorrect.');
    }
    const pwError = validatePassword(req.body.newPassword);
    if (pwError) throw new AppError(400, pwError);
    user.password = req.body.newPassword;
    await user.save();
    res.json({ message: 'Password changed.' });
  })
);

export default router;
