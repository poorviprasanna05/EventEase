import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const booleanQuery = z.preprocess((val) => {
  if (typeof val === 'string') {
    if (val.toLowerCase() === 'true') return true;
    if (val.toLowerCase() === 'false') return false;
  }
  return val;
}, z.boolean());

export const notificationIdParamSchema = {
  params: z.object({
    id: z.string().regex(objectIdRegex, 'Invalid notification ID format'),
  }),
};

export const listNotificationsQuerySchema = {
  query: z.object({
    unreadOnly: booleanQuery.optional().default(false),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  }),
};
