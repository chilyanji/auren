export const serializeOrderSummary = (o) => ({
  orderNumber: o.orderNumber,
  status: o.status,
  placedAt: o.placedAt,
  itemCount: o.items.reduce((s, i) => s + i.quantity, 0),
  total: o.amounts.total,
  payment: { method: o.payment.method, status: o.payment.status },
  preview: o.items.slice(0, 3).map((i) => ({
    name: i.name, brand: i.brand, slug: i.slug,
    volumeMl: i.volumeMl, imageUrl: i.imageUrl, quantity: i.quantity,
  })),
});

export const serializeOrder = (o) => ({
  orderNumber: o.orderNumber,
  status: o.status,
  statusHistory: o.statusHistory,
  placedAt: o.placedAt,
  cancelledAt: o.cancelledAt,
  cancellationReason: o.cancellationReason,
  customerNote: o.customerNote,
  items: o.items.map((i) => ({
    productId: String(i.product),
    sku: i.sku, name: i.name, brand: i.brand, slug: i.slug,
    imageUrl: i.imageUrl, volumeMl: i.volumeMl, packType: i.packType,
    mrp: i.mrp, price: i.price, quantity: i.quantity, lineTotal: i.lineTotal,
  })),
  shippingAddress: o.shippingAddress,
  amounts: o.amounts,
  coupon: o.coupon?.code ? o.coupon : null,
  payment: {
    method: o.payment.method,
    status: o.payment.status,
    paidAt: o.payment.paidAt,
    // Gateway ids and signatures are never exposed to the customer.
  },
  shipment: o.shipment,
});
