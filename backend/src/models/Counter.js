import mongoose from 'mongoose';

/* Atomic sequence source for human-readable order numbers.
   findOneAndUpdate with $inc is a single atomic operation, so two
   concurrent placements can never receive the same number. */
const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },   // e.g. "order:2026"
    seq: { type: Number, default: 0 },
  },
  { versionKey: false },
);

const Counter = mongoose.model('Counter', counterSchema);

/** Returns the next value for a named sequence, creating it if absent. */
export async function nextSequence(key) {
  const doc = await Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true },
  );
  return doc.seq;
}

export default Counter;
