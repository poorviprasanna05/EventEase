import mongoose from 'mongoose';

const TRANSIENT_LABELS = new Set([
  'TransientTransactionError',
  'UnknownTransactionCommitResult',
]);

function isRetryableTransactionError(error) {
  if (!error) return false;
  if (error.code === 112) return true; // MongoDB WriteConflict
  if (typeof error.hasErrorLabel === 'function') {
    for (const label of TRANSIENT_LABELS) {
      if (error.hasErrorLabel(label)) return true;
    }
  }
  if (Array.isArray(error.errorLabels)) {
    return error.errorLabels.some((label) => TRANSIENT_LABELS.has(label));
  }
  return false;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes `work(session)` inside a MongoDB ACID transaction, safely retrying
 * transient transaction and write-conflict errors.
 */
export async function runInTransaction(work, { maxRetries = 10 } = {}) {
  let attempt = 0;

  while (true) {
    attempt += 1;
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority' },
          readPreference: 'primary',
        }
      );
      return result;
    } catch (error) {
      if (attempt < maxRetries && isRetryableTransactionError(error)) {
        const backoffMs = 20 * attempt + Math.floor(Math.random() * 25);
        await sleep(backoffMs);
        continue;
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }
}
