import { User } from '../models/User.js';
import { Supplier } from '../models/Supplier.js';
import { Cart } from '../models/Cart.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ROLES } from '../config/constants.js';
import {
  issueTokens,
  verifyRefreshToken,
  REFRESH_COOKIE,
  refreshCookieOptions,
} from '../utils/tokens.js';

/** Everything the client needs about the signed-in identity, in one shape. */
async function buildSession(user) {
  const payload = { user: user.toJSON() };
  if (user.role === ROLES.SUPPLIER) {
    const supplier = await Supplier.findOne({ user: user._id });
    payload.supplier = supplier ? supplier.toJSON() : null;
  }
  return payload;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, businessName } = req.body;

  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = await User.create({ name, email, password, role, phone });

  if (role === ROLES.SUPPLIER) {
    // A stub profile so the supplier has something to complete during onboarding.
    await Supplier.create({
      user: user._id,
      businessName: businessName?.trim() || `${name}'s Textiles`,
      contact: { email: user.email, phone: phone || '' },
    });
  } else {
    await Cart.create({ user: user._id, items: [] });
  }

  const tokens = issueTokens(user);
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, refreshCookieOptions());

  res.status(201).json({
    success: true,
    message: 'Account created',
    data: { ...(await buildSession(user)), ...tokens },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  // Same message for both branches — do not reveal which emails are registered.
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Incorrect email or password');
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  const tokens = issueTokens(user);
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, refreshCookieOptions());

  res.json({
    success: true,
    message: `Welcome back, ${user.name.split(' ')[0]}`,
    data: { ...(await buildSession(user)), ...tokens },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE];
  if (!token) throw ApiError.unauthorized('No refresh token supplied');

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw ApiError.unauthorized('Your session has expired — please sign in again');
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account no longer available');

  const tokens = issueTokens(user);
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, refreshCookieOptions());

  res.json({ success: true, data: { ...(await buildSession(user)), ...tokens } });
});

export const logout = asyncHandler(async (_req, res) => {
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
  res.json({ success: true, message: 'Signed out' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildSession(req.user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, avatarUrl, buyerProfile } = req.body;

  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (avatarUrl !== undefined) req.user.avatarUrl = avatarUrl;

  if (buyerProfile && req.user.role === ROLES.BUYER) {
    req.user.buyerProfile = {
      ...(req.user.buyerProfile?.toObject?.() ?? req.user.buyerProfile ?? {}),
      ...buyerProfile,
      defaultShipping: {
        ...(req.user.buyerProfile?.defaultShipping ?? {}),
        ...(buyerProfile.defaultShipping ?? {}),
      },
    };
  }

  await req.user.save();
  res.json({ success: true, message: 'Profile updated', data: await buildSession(req.user) });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Your current password is incorrect');
  }

  user.password = newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated' });
});
