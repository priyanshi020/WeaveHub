import asyncHandler from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';

/**
 * Stores product images on local disk and returns absolute URLs.
 * A production deployment would swap the multer storage engine for S3/Cloudinary
 * without any change to this contract.
 */
export const uploadProductImages = asyncHandler(async (req, res) => {
  if (!req.files?.length) throw ApiError.badRequest('Select at least one image');

  const base = `${req.protocol}://${req.get('host')}`;
  res.status(201).json({
    success: true,
    message: `${req.files.length} image(s) uploaded`,
    data: req.files.map((f) => ({
      url: `${base}/uploads/${f.filename}`,
      filename: f.filename,
      size: f.size,
      mimetype: f.mimetype,
    })),
  });
});
