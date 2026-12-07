import { z } from "zod";
import { EventCategory } from "../models/types";
import { emailRegex, nameRegex } from "./organiser.validation";

const getEventsQuerySchema = z.strictObject({
  search: z.string().trim().min(1).max(100).optional(),
  category: z.nativeEnum(EventCategory).optional(),
  featured: z.enum(["true", "false"])
    .transform(value => value === "true")
    .optional(),

  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const slugSchema = z.strictObject({
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(150, 'Slug cannot exceed 150 characters')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Invalid slug format'
    ),
});


const registrationBodySchema = z.strictObject({
  answers: z.record(
    z.string(),
    z.union([z.string(), z.boolean()])
  ),
});


const workshopRegistrationParamsSchema = z.strictObject({
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .max(150, 'Slug cannot exceed 150 characters')
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Invalid slug format'
    ),
  workshopId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid workshop ID'),
});

const waitlistBodySchema = z.strictObject({
  name: z
    .string({ required_error: 'Name is required' })
    .trim()
    .min(2, 'Name must contain at least 2 characters')
    .max(100, 'Name must not exceed 100 characters')
    .regex(nameRegex, 'Name contains invalid characters'),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .toLowerCase()
    .min(5, 'Email is too short')
    .max(254, 'Email is too long')
    .regex(emailRegex, 'Enter a valid email address'),
});

export {getEventsQuerySchema , slugSchema, registrationBodySchema, workshopRegistrationParamsSchema, waitlistBodySchema}