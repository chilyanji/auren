// Intl handles Indian digit grouping correctly: ₹1,23,456 — not ₹123,456.
// The formatter is created once at module load, not per call. Constructing
// an Intl.NumberFormat is expensive; reusing it matters inside a product grid.
const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export const formatPrice = (value) => inr.format(value);

export const formatVolume = (ml) => `${ml} ml`;