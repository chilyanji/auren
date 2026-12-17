// Single place for brand-level strings. Nothing else should hard-code these.
//
// Every value starting with "TODO" is shown on the live site as-is, on
// purpose — the legal pages must not go live with invented details.
// test-phase12b.ps1 lists any that are still unfilled.

const runtimeOrigin = typeof window !== 'undefined' ? window.location.origin : '';

export const site = {
  name: 'Sillage',
  tagline: 'Niche & luxury fragrance',
  email: 'care@sillage.in',
  phone: '+91 00000 00000',
  address: 'Ghaziabad, Uttar Pradesh, India',
  currencySymbol: '₹', // ₹
  social: {
    instagram: 'https://instagram.com/',
    facebook: 'https://facebook.com/',
    youtube: 'https://youtube.com/',
  },

  /* ---- Phase 12b: SEO ---- */

  /* Public address of the storefront, for canonical and Open Graph URLs.
     Set VITE_SITE_URL in frontend/.env.production (no trailing slash);
     in development the current origin is used. */
  url: (import.meta.env.VITE_SITE_URL || runtimeOrigin).replace(/\/+$/, ''),
  defaultTitle: 'Sillage — Niche & Luxury Fragrance',
  defaultDescription:
    'Niche and luxury fragrance, attars and perfume oils. Discovery sets available on every house.',
  /** 1200 x 630, in frontend/public. Used when a page has no image of its own. */
  defaultOgImage: '/og-default.jpg',

  /* ---- Phase 12b: contact & legal ---- */

  supportHours: 'Monday to Saturday, 10:00 to 18:00 IST',
  /** WhatsApp number as digits with country code, e.g. '919812345678'. Empty hides it. */
  whatsapp: '',

  /* The footer sign-up form stays hidden until it is wired to a real
     backend — it used to show "check your inbox" while sending nothing. */
  newsletterEnabled: false,

  /* Shown in the announcement bar as a promise on every page. Turn on ONLY
     if every parcel really leaves with a free vial — nothing in the order
     system adds one automatically. */
  freeVialWithEveryOrder: false,

  /* Required on the site by the Consumer Protection (E-Commerce) Rules,
     2020: legal name, address, and the grievance officer's name,
     designation and contact details. Fill these in before launch. */
  legal: {
    entityName: 'TODO: registered business name',
    registeredAddress: 'TODO: registered address with PIN code',
    gstin: 'TODO: GSTIN',
    /** Courts named in the Terms of Service. */
    jurisdiction: 'Ghaziabad, Uttar Pradesh',
    grievanceOfficer: {
      name: 'TODO: full name',
      designation: 'Grievance Officer',
      email: 'TODO: grievance email',
      phone: 'TODO: grievance phone',
    },
    /** Shown as "Last updated" on the privacy and terms pages. */
    policiesUpdated: '27 November 2026',
  },
};

/** True for values that were never filled in (TODO markers, the 00000 phone). */
export const isPlaceholder = (value) =>
  !value || /^TODO/i.test(String(value)) || /0{5}/.test(String(value));
