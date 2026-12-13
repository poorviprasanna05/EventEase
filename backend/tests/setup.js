import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { User } from '../src/models/User.js';
import { StudentRecord } from '../src/models/StudentRecord.js';
import { Club } from '../src/models/Club.js';
import { Venue } from '../src/models/Venue.js';
import { Event } from '../src/models/Event.js';
import { Registration } from '../src/models/Registration.js';
import { Notification } from '../src/models/Notification.js';
import { BookingLock } from '../src/models/BookingLock.js';

let replSet;

export async function startTestDatabase() {
  process.env.NODE_ENV = 'test';
  replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });

  const uri = replSet.getUri();
  await mongoose.connect(uri);

  await Promise.all([
    User.syncIndexes(),
    StudentRecord.syncIndexes(),
    Club.syncIndexes(),
    Venue.syncIndexes(),
    Event.syncIndexes(),
    Registration.syncIndexes(),
    Notification.syncIndexes(),
    BookingLock.syncIndexes(),
  ]);

  return uri;
}

export async function clearTestDatabase() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function stopTestDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (replSet) {
    await replSet.stop();
  }
}
