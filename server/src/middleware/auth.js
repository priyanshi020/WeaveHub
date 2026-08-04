import { User } from '../models/User.js';
import { Supplier } from '../models/Supplier.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

const extractToken = (req) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
};

/** Rejects the request unless a valid access token maps to an active user. */
export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized('Sign in to continue');

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw ApiError.unauthorized(
      err.name === 'TokenExpiredError' ? 'Session expired' : 'Invalid session token'
    );
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account no longer available');

  req.user = user;
  return next();
});

/** Attaches req.user when a token is present, but never blocks the request. */
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (user?.isActive) req.user = user;
  } catch {
    /* an invalid token simply means "anonymous" on public routes */
  }
  return next();
});

/** Role gate. `restrictTo('supplier')` after `protect`. */
export const restrictTo =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized('Sign in to continue'));
    if (!roles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(`This area is for ${roles.join(' or ')} accounts`)
      );
    }
    return next();
  };

/**
 * Loads the supplier profile owned by the signed-in user onto req.supplier.
 * Every supplier-scoped query filters by this, which is what prevents one
 * supplier from reading or mutating another's inventory and orders.
 */
export const withSupplierProfile = asyncHandler(async (req, _res, next) => {
  const supplier = await Supplier.findOne({ user: req.user._id });
  if (!supplier) {
    throw ApiError.forbidden('Complete supplier onboarding before using this feature');
  }
  req.supplier = supplier;
  return next();
});

/** Blocks feature routes until the account has finished onboarding. */
export const requireOnboarding = (req, _res, next) => {
  if (!req.user?.onboardingCompleted) {
    return next(new ApiError(428, 'Complete onboarding to continue'));
  }
  return next();
};
