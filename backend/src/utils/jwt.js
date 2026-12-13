import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const JWT_OPTIONS = {
  algorithm: 'HS256',
  issuer: 'eventease-api',
  audience: 'eventease-client',
};

/**
 * Generates a signed JWT containing only minimal identity claims (`sub`, `role`).
 */
export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    env.JWT_SECRET,
    {
      ...JWT_OPTIONS,
      expiresIn: env.JWT_EXPIRES_IN,
    }
  );
}

/**
 * Verifies the JWT signature, algorithm, issuer, and audience.
 */
export function verifyAccessToken(token) {
  return jwt.verify(token, env.JWT_SECRET, {
    algorithms: [JWT_OPTIONS.algorithm],
    issuer: JWT_OPTIONS.issuer,
    audience: JWT_OPTIONS.audience,
  });
}
