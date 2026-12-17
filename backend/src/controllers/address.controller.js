import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import ApiError from '../utils/ApiError.js';

const MAX_ADDRESSES = 10;

/** GET /api/addresses */
export const listAddresses = asyncHandler(async (req, res) => {
  sendSuccess(res, { data: { addresses: req.user.addresses } });
});

/** POST /api/addresses */
export const addAddress = asyncHandler(async (req, res) => {
  if (req.user.addresses.length >= MAX_ADDRESSES) {
    throw ApiError.conflict(`You can save at most ${MAX_ADDRESSES} addresses`);
  }

  // Whitelist — never spread req.body onto a subdocument.
  const { label, fullName, phone, line1, line2, city, state, pincode, isDefault } = req.body;

  req.user.addresses.push({
    label, fullName, phone, line1, line2: line2 ?? '', city, state, pincode,
    // First address is always the default, whatever the client sent.
    isDefault: req.user.addresses.length === 0 ? true : Boolean(isDefault),
  });

  // The User pre('save') hook enforces exactly one default.
  await req.user.save();
  sendSuccess(res, { status: 201, message: 'Address saved', data: { addresses: req.user.addresses } });
});

/** PATCH /api/addresses/:addressId */
export const updateAddress = asyncHandler(async (req, res) => {
  const address = req.user.addresses.id(req.params.addressId);
  if (!address) throw ApiError.notFound('Address not found');

  for (const field of ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'pincode']) {
    if (req.body[field] !== undefined) address[field] = req.body[field];
  }
  if (req.body.isDefault === true) address.isDefault = true;

  await req.user.save();
  sendSuccess(res, { message: 'Address updated', data: { addresses: req.user.addresses } });
});

/** DELETE /api/addresses/:addressId */
export const deleteAddress = asyncHandler(async (req, res) => {
  const address = req.user.addresses.id(req.params.addressId);
  if (!address) throw ApiError.notFound('Address not found');

  const wasDefault = address.isDefault;
  req.user.addresses.pull({ _id: address._id });

  // Promote the next one rather than leaving the book without a default.
  if (wasDefault && req.user.addresses.length) req.user.addresses[0].isDefault = true;

  await req.user.save();
  sendSuccess(res, { message: 'Address removed', data: { addresses: req.user.addresses } });
});

/** POST /api/addresses/:addressId/default */
export const setDefaultAddress = asyncHandler(async (req, res) => {
  const address = req.user.addresses.id(req.params.addressId);
  if (!address) throw ApiError.notFound('Address not found');

  req.user.addresses.forEach((a) => { a.isDefault = false; });
  address.isDefault = true;

  // markModified is needed because we mutated array elements in place.
  req.user.markModified('addresses');
  await req.user.save();

  sendSuccess(res, { message: 'Default address updated', data: { addresses: req.user.addresses } });
});
