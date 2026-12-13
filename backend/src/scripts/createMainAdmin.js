import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { BCRYPT_SALT_ROUNDS, ROLES } from '../constants/roles.js';
import { User } from '../models/User.js';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character');

/**
 * Idempotent bootstrap helper to create the single initial Main Admin account.
 * Must NEVER be exposed as a public HTTP endpoint.
 */
export async function bootstrapMainAdmin({ name, email, password } = {}) {
  const adminName = (name ?? env.INITIAL_ADMIN_NAME ?? '').trim();
  const adminEmail = (email ?? env.INITIAL_ADMIN_EMAIL ?? '').trim().toLowerCase();
  const adminPassword = password ?? env.INITIAL_ADMIN_PASSWORD ?? '';

  if (!adminName || !adminEmail || !adminPassword) {
    throw new Error(
      'INITIAL_ADMIN_NAME, INITIAL_ADMIN_EMAIL, and INITIAL_ADMIN_PASSWORD must be provided.'
    );
  }

  z.string().email('INITIAL_ADMIN_EMAIL must be a valid email address').parse(adminEmail);
  strongPasswordSchema.parse(adminPassword);

  const existingAdmin = await User.findOne({ role: ROLES.MAIN_ADMIN });
  if (existingAdmin) {
    return {
      created: false,
      reason: 'A Main Admin account already exists.',
      admin: existingAdmin,
    };
  }

  const emailTaken = await User.findOne({ email: adminEmail });
  if (emailTaken) {
    throw new Error(`Email ${adminEmail} is already assigned to another user.`);
  }

  const passwordHash = await bcrypt.hash(adminPassword, BCRYPT_SALT_ROUNDS);

  const admin = await User.create({
    name: adminName,
    email: adminEmail,
    passwordHash,
    role: ROLES.MAIN_ADMIN,
    isActive: true,
  });

  return {
    created: true,
    admin,
  };
}

const isDirectExecution =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectExecution) {
  (async () => {
    try {
      await connectDB();
      const result = await bootstrapMainAdmin();
      if (result.created) {
        console.log(`Initial Main Admin created successfully: ${result.admin.email}`);
      } else {
        console.log(`Skipped: ${result.reason} (${result.admin.email})`);
      }
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      console.error('Main Admin bootstrap failed:', error.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
