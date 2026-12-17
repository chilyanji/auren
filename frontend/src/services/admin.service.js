import { api, unwrap, unwrapWithMeta } from './api.js';

const qs = (params = {}) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const adminService = {
  uploads: {
    /**
     * Multipart upload.
     *
     * Content-Type MUST be cleared. The shared axios instance defaults
     * to application/json; FormData needs the browser to set
     * multipart/form-data WITH its generated boundary, and a
     * hand-written header has no boundary — the server then parses
     * zero files and reports "choose at least one image".
     */
    images: (files) => {
      const fd = new FormData();
      for (const f of files) fd.append('images', f);
      return api
        .post('/admin/uploads/images', fd, { headers: { 'Content-Type': undefined } })
        .then(unwrap);
    },
    remove:  (filename) => api.delete(`/admin/uploads/images/${filename}`).then(unwrap),
    orphans: ()         => api.get('/admin/uploads/orphans').then(unwrap),
  },

  summary: (days = 30) => api.get(`/admin/analytics/summary?days=${days}`).then(unwrap),

  products: {
    list:    (params) => api.get(`/admin/products${qs(params)}`).then(unwrapWithMeta),
    get:     (id)     => api.get(`/admin/products/${id}`).then(unwrap),
    create:  (body)   => api.post('/admin/products', body).then(unwrap),
    update:  (id, b)  => api.patch(`/admin/products/${id}`, b).then(unwrap),
    remove:  (id)     => api.delete(`/admin/products/${id}`).then(unwrap),
    setStock:(id, b)  => api.post(`/admin/products/${id}/stock`, b).then(unwrap),
    history: (id)     => api.get(`/admin/products/${id}/stock-history`).then(unwrap),
  },

  orders: {
    list:     (params) => api.get(`/admin/orders${qs(params)}`).then(unwrapWithMeta),
    get:      (n)      => api.get(`/admin/orders/${n}`).then(unwrap),
    status:   (n, b)   => api.patch(`/admin/orders/${n}/status`, b).then(unwrap),
    shipment: (n, b)   => api.patch(`/admin/orders/${n}/shipment`, b).then(unwrap),
    cancel:   (n, b)   => api.post(`/admin/orders/${n}/cancel`, b).then(unwrap),
    refund:   (n, b)   => api.post(`/admin/orders/${n}/refund`, b).then(unwrap),
  },

  customers: {
    list:      (params) => api.get(`/admin/customers${qs(params)}`).then(unwrapWithMeta),
    get:       (id)     => api.get(`/admin/customers/${id}`).then(unwrap),
    setActive: (id, on) => api.patch(`/admin/customers/${id}`, { isActive: on }).then(unwrap),
  },

  brands: {
    list:   ()       => api.get('/admin/brands').then(unwrap),
    create: (b)      => api.post('/admin/brands', b).then(unwrap),
    update: (id, b)  => api.patch(`/admin/brands/${id}`, b).then(unwrap),
    remove: (id)     => api.delete(`/admin/brands/${id}`).then(unwrap),
  },

  coupons: {
    list:   ()       => api.get('/admin/coupons').then(unwrap),
    create: (b)      => api.post('/admin/coupons', b).then(unwrap),
    update: (id, b)  => api.patch(`/admin/coupons/${id}`, b).then(unwrap),
    remove: (id)     => api.delete(`/admin/coupons/${id}`).then(unwrap),
  },
};

/** Pulls per-field errors out of a 422, or a single banner message. */
export function splitApiError(err) {
  if (err?.details?.length) {
    return { fields: Object.fromEntries(err.details.map((d) => [d.field, d.message])), message: '' };
  }
  return { fields: {}, message: err?.message ?? 'Something went wrong' };
}
