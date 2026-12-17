import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import ApiError from '../../utils/ApiError.js';
import User from '../../models/User.js';
import Order from '../../models/Order.js';

/** GET /api/admin/customers */
export const listCustomers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.active === '0') filter.isActive = false;
  if (req.query.q) {
    const rx = new RegExp(String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  /* One aggregation for the whole page rather than a query per row —
     the N+1 that turns a 20-row table into 21 round trips. */
  const stats = await Order.aggregate([
    { $match: { user: { $in: users.map((u) => u._id) }, status: { $ne: 'cancelled' } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$amounts.total' } } },
  ]);
  const byUser = new Map(stats.map((s) => [String(s._id), s]));

  sendSuccess(res, {
    data: users.map((u) => ({
      _id: String(u._id),
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      isActive: u.isActive,
      addressCount: u.addresses?.length ?? 0,
      joinedAt: u.createdAt,
      lastLoginAt: u.lastLoginAt,
      orders: byUser.get(String(u._id))?.orders ?? 0,
      spent: byUser.get(String(u._id))?.spent ?? 0,
    })),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

/** GET /api/admin/customers/:id */
export const getCustomer = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user) throw ApiError.notFound('Customer not found');

  const orders = await Order.find({ user: user._id })
    .sort({ placedAt: -1 }).limit(20)
    .select('orderNumber status placedAt amounts.total payment.method payment.status')
    .lean();

  sendSuccess(res, {
    data: {
      customer: {
        _id: String(user._id),
        name: user.name, email: user.email, phone: user.phone,
        role: user.role, isActive: user.isActive,
        addresses: user.addresses ?? [],
        joinedAt: user.createdAt, lastLoginAt: user.lastLoginAt,
      },
      orders: orders.map((o) => ({
        orderNumber: o.orderNumber, status: o.status, placedAt: o.placedAt,
        total: o.amounts.total,
        paymentMethod: o.payment.method, paymentStatus: o.payment.status,
      })),
    },
  });
});

/** PATCH /api/admin/customers/:id   { isActive } */
export const setCustomerActive = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('Customer not found');

  /* Locking yourself out of the admin panel is a support ticket nobody
     enjoys. The guard costs one comparison. */
  if (String(user._id) === String(req.user._id)) {
    throw ApiError.badRequest('You cannot disable your own account');
  }
  if (user.role === 'admin' && req.body.isActive === false) {
    throw ApiError.forbidden('Disable an administrator from the database, deliberately');
  }

  user.isActive = Boolean(req.body.isActive);
  await user.save();

  sendSuccess(res, {
    message: user.isActive ? 'Account enabled' : 'Account disabled',
    data: { _id: String(user._id), isActive: user.isActive },
  });
});
