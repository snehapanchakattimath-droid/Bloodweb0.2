import mongoose from 'mongoose';

/**
 * Runs an operation inside a MongoDB transaction when supported (replica set / Atlas).
 * Falls back gracefully on standalone MongoDB instances where transactions are unavailable,
 * relying on atomic conditional queries for single-document consistency.
 */
export async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const msg = error?.message || '';
    const isStandaloneUnsupported =
      error?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set member') ||
      msg.includes('does not support transactions');

    if (isStandaloneUnsupported) {
      return work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}
