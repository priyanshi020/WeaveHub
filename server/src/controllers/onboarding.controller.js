import { Supplier } from '../models/Supplier.js';
import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { ROLES } from '../config/constants.js';

/** Strips empty strings so blank optional fields don't overwrite good data. */
const clean = (obj = {}) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );

export const completeBuyerOnboarding = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.BUYER) throw ApiError.forbidden('This step is for buyer accounts');

  const existing = req.user.buyerProfile?.toObject?.() ?? req.user.buyerProfile ?? {};
  req.user.buyerProfile = { ...existing, ...clean(req.body) };
  req.user.onboardingCompleted = true;
  await req.user.save();

  res.json({
    success: true,
    message: 'Preferences saved — your marketplace is now personalised',
    data: { user: req.user.toJSON() },
  });
});

export const completeSupplierOnboarding = asyncHandler(async (req, res) => {
  if (req.user.role !== ROLES.SUPPLIER) {
    throw ApiError.forbidden('This step is for supplier accounts');
  }

  const supplier =
    (await Supplier.findOne({ user: req.user._id })) ??
    new Supplier({ user: req.user._id, businessName: req.body.businessName });

  const body = req.body;
  const scalar = [
    'businessName',
    'businessType',
    'tagline',
    'description',
    'logoUrl',
    'coverUrl',
    'categories',
    'fabricTypes',
    'certifications',
    'moq',
    'moqUnit',
    'leadTimeDays',
    'establishedYear',
  ];
  for (const key of scalar) if (body[key] !== undefined && body[key] !== '') supplier[key] = body[key];

  if (body.contact) supplier.contact = { ...supplier.contact?.toObject?.(), ...clean(body.contact) };
  if (body.address) supplier.address = { ...supplier.address?.toObject?.(), ...clean(body.address) };
  if (body.operatingHours?.length) supplier.operatingHours = body.operatingHours;

  supplier.onboardingCompleted = true;
  await supplier.save();

  req.user.onboardingCompleted = true;
  await req.user.save();

  res.json({
    success: true,
    message: 'Business profile ready — you can start listing fabrics',
    data: { user: req.user.toJSON(), supplier: supplier.toJSON() },
  });
});

/** Lets a buyer or supplier skip onboarding and fill details in later. */
export const skipOnboarding = asyncHandler(async (req, res) => {
  req.user.onboardingCompleted = true;
  await req.user.save();

  if (req.user.role === ROLES.SUPPLIER) {
    await Supplier.updateOne({ user: req.user._id }, { $set: { onboardingCompleted: true } });
  }

  res.json({ success: true, message: 'You can complete your profile any time from settings' });
});
