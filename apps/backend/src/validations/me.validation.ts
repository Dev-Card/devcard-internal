import mongoose from 'mongoose';
import { z } from 'zod';

const objectIdSchema = z.string().refine(
  id => mongoose.Types.ObjectId.isValid(id),
  { message: 'Invalid ID' },
);

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

const registrationParamsSchema = z.object({
  registrationId: objectIdSchema,
});

const ticketParamsSchema = z.object({
  ticketId: objectIdSchema,
});

const notificationParamsSchema = z.object({
  notificationId: objectIdSchema,
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').optional(),
  email: z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(254, 'Email address is too long')
  .email('Enter a valid email address')
  .refine(
    email => {
      const [local, domain] = email.split('@');

      if (!local || !domain || local.length > 64) return false;
      if (domain.startsWith('.') || domain.endsWith('.')) return false;
      if (!domain.includes('.')) return false;
      if (domain.split('.').some(part => !part || part.length > 63)) return false;

      return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local) &&
        domain.split('.').every(part =>
          /^[a-zA-Z0-9-]+$/.test(part) &&
          !part.startsWith('-') &&
          !part.endsWith('-')
        );
    },
    { message: 'Enter a valid email address' },
  ).optional()
}).refine(data => Object.keys(data).length > 0, {
  message: 'At least one field is required',
});

export {
    objectIdSchema, 
    paginationSchema, 
    registrationParamsSchema, 
    ticketParamsSchema, 
    notificationParamsSchema,
    updateProfileSchema
}