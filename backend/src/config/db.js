import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let dnsConfigured = false;

function configureDnsServers() {
  if (!dnsConfigured) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    dnsConfigured = true;
  }
}

function summarizeMongoUri(uri) {
  try {
    const parsed = new URL(uri);
    return {
      protocol: parsed.protocol,
      host: parsed.host,
      database: parsed.pathname.replace(/^\//, '') || '(default)',
      queryKeys: Array.from(parsed.searchParams.keys()),
      hasUsername: Boolean(parsed.username),
      hasPassword: Boolean(parsed.password),
    };
  } catch (parseErr) {
    return {
      parseError: parseErr.message,
    };
  }
}

function logSafeConnectionDiagnostics(uri, error) {
  if (env.NODE_ENV === 'test') return;

  const uriSummary = summarizeMongoUri(uri);
  console.error('MongoDB connection diagnostic summary:', {
    errorName: error?.name,
    errorCode: error?.code,
    uriSummary,
    topologyType: error?.reason?.type,
  });

  const servers = error?.reason?.servers;
  if (servers instanceof Map) {
    for (const [address, desc] of servers.entries()) {
      console.error(`  Server [${address}] -> type=${desc.type}, error=${desc.error?.message || 'none'}`);
    }
  }
}

export async function connectDB(uri = env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MongoDB connection URI is missing.');
  }

  configureDnsServers();
  mongoose.set('strictQuery', true);

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    return mongoose.connection;
  } catch (error) {
    logSafeConnectionDiagnostics(uri, error);
    throw error;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
