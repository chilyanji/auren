/**
 * Per-suite database lifecycle.
 *
 * Each suite connects to the in-memory mongod (URI from globalSetup),
 * and drops all collections between tests to prevent cross-test leakage.
 */
import mongoose from 'mongoose';

export async function connectTestDb() {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI);
  }
}

export async function clearTestDb() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((c) => c.deleteMany()));
}

export async function disconnectTestDb() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}
