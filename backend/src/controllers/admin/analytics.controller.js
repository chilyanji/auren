import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import Order from '../../models/Order.js';
import Product from '../../models/Product.js';
import User from '../../models/User.js';

/* Revenue counts an order once the money is real: an online order that
   is paid, or a COD order that reached the customer. Counting every
   'confirmed' order would book revenue for parcels that may still be
   cancelled or refused at the door. */
const REVENUE_MATCH = {
  $or: [
    { 'payment.status': 'paid' },
    { 'payment.method': 'cod', status: 'delivered' },
  ],
  status: { $nin: ['cancelled', 'returned'] },
};

/** GET /api/admin/analytics/summary */
export const summary = asyncHandler(async (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [
    revenueAgg, orderCounts, statusCounts, customers, productStats,
    revenueByDay, topProducts, lowStock, recentOrders,
  ] = await Promise.all([
    Order.aggregate([
      { $match: REVENUE_MATCH },
      { $group: {
        _id: null,
        total: { $sum: '$amounts.total' },
        count: { $sum: 1 },
        avg:   { $avg: '$amounts.total' },
      } },
    ]),

    Order.aggregate([
      { $match: { placedAt: { $gte: since } } },
      { $group: { _id: null, count: { $sum: 1 }, value: { $sum: '$amounts.total' } } },
    ]),

    Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),

    User.countDocuments({ role: 'customer' }),

    Product.aggregate([
      { $group: {
        _id: '$status',
        count: { $sum: 1 },
      } },
    ]),

    /* Daily revenue series. Grouping on a formatted date string keeps
       the output sortable and avoids timezone drift in the client. */
    Order.aggregate([
      { $match: { ...REVENUE_MATCH, placedAt: { $gte: since } } },
      { $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$placedAt' } },
        revenue: { $sum: '$amounts.total' },
        orders:  { $sum: 1 },
      } },
      { $sort: { _id: 1 } },
    ]),

    Order.aggregate([
      { $match: { ...REVENUE_MATCH, placedAt: { $gte: since } } },
      { $unwind: '$items' },
      { $group: {
        _id: { sku: '$items.sku', name: '$items.name', brand: '$items.brand', slug: '$items.slug' },
        units:   { $sum: '$items.quantity' },
        revenue: { $sum: '$items.lineTotal' },
      } },
      { $sort: { units: -1 } },
      { $limit: 8 },
    ]),

    Product.aggregate([
      { $match: { status: 'published' } },
      { $unwind: '$variants' },
      { $match: { 'variants.isActive': true, 'variants.stock': { $lte: 5 } } },
      { $project: {
        _id: 0,
        productId: '$_id', slug: 1, name: 1, brand: '$brandName',
        sku: '$variants.sku', volumeMl: '$variants.volumeMl', stock: '$variants.stock',
      } },
      { $sort: { stock: 1 } },
      { $limit: 20 },
    ]),

    Order.find().sort({ placedAt: -1 }).limit(8)
      .select('orderNumber status placedAt amounts.total payment.method payment.status')
      .lean(),
  ]);

  const byStatus = Object.fromEntries(statusCounts.map((s) => [s._id, s.count]));
  const byProductStatus = Object.fromEntries(productStats.map((s) => [s._id, s.count]));

  sendSuccess(res, {
    data: {
      windowDays: days,
      revenue: {
        allTime: revenueAgg[0]?.total ?? 0,
        paidOrders: revenueAgg[0]?.count ?? 0,
        averageOrderValue: Math.round(revenueAgg[0]?.avg ?? 0),
      },
      window: {
        orders: orderCounts[0]?.count ?? 0,
        value:  orderCounts[0]?.value ?? 0,
      },
      counts: {
        customers,
        products: Object.values(byProductStatus).reduce((a, b) => a + b, 0),
        published: byProductStatus.published ?? 0,
        draft: byProductStatus.draft ?? 0,
        archived: byProductStatus.archived ?? 0,
      },
      ordersByStatus: byStatus,
      revenueByDay: revenueByDay.map((d) => ({ date: d._id, revenue: d.revenue, orders: d.orders })),
      topProducts: topProducts.map((t) => ({ ...t._id, units: t.units, revenue: t.revenue })),
      lowStock,
      recentOrders: recentOrders.map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        placedAt: o.placedAt,
        total: o.amounts.total,
        paymentMethod: o.payment.method,
        paymentStatus: o.payment.status,
      })),
    },
  });
});
