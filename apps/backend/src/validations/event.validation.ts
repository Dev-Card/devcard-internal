import { z } from "zod";
import { EventCategory , EventVisibility, RegistrationMode} from "../models/types";
import { emailRegex, nameRegex } from "./organiser.validation";
import mongoose from "mongoose";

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
  workshopId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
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

const eventIdSchema = z.strictObject({
 eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
});

const updateEventSettingsSchema = z.object({
  visibility: z.nativeEnum(EventVisibility).optional(),
  registrationMode: z.nativeEnum(RegistrationMode).optional(),
  capacity: z.number().int().positive().optional(),
  timezone: z.string().min(1).optional(),
  locale: z.string().min(2).optional(),
  customDomain: z.string().nullable().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one setting must be provided' }
);

const eventWebsiteSchema = z.object({
  theme: z.object({
    primaryColor: z.string().min(1),
    backgroundColor: z.string().min(1),
    fontFamily: z.string().min(1),
  }).strict(),

  sections: z.array(
    z.object({
      type: z.string().min(1),
      label: z.string().min(1),
      enabled: z.boolean(),
      order: z.number().int().nonnegative(),
    }).strict()
  ),
}).strict();

export {
  getEventsQuerySchema 
  ,slugSchema,
  registrationBodySchema,
  workshopRegistrationParamsSchema,
  waitlistBodySchema,
  eventIdSchema,
  updateEventSettingsSchema,
  eventWebsiteSchema
}