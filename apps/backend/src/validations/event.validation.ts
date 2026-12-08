import { z } from "zod";
import { 
  EventCategory ,
  EventVisibility,
  RegistrationMode,
  RegistrationStatus,
  CheckInStatus,
  TicketVisibility
} from "../models/types";
import { emailRegex, nameRegex } from "./organiser.validation";
import mongoose from "mongoose";
import { Types } from "mongoose";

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

const registrationFormSchema = z.object({
  fields: z.array(
    z.object({
      name: z.string().min(1, 'Field name is required'),
      label: z.string().min(1, 'Field label is required'),
      required: z.boolean(),
      placeholder: z.string(),
      order: z.number().int().nonnegative(),
    }).strict()
  ).min(1, 'At least one field is required'),

  consentLabel: z.string().min(1, 'Consent label is required'),
}).strict();

const attendeeQuerySchema = z.object({
  search: z.string().optional(),
  status: z.nativeEnum(RegistrationStatus).optional(),
  checkInStatus: z.nativeEnum(CheckInStatus).optional(),
  category: z.string().optional(),
  limit: z.coerce.number().int().positive().max(100).default(20),
}).strict();

const reqistrationIdAndEventIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  registrationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});
const attendeeNoteSchema = z.object({
  body: z.string()
    .trim()
    .min(1, 'Note cannot be empty')
    .max(1000, 'Note cannot exceed 1000 characters'),
}).strict();

const bulkAttendeeSchema = z.object({
  registrationIds: z.array(
    z.string().refine(
      (id) => Types.ObjectId.isValid(id),
      'Invalid registration ID'
    )
  ).min(1),

  action: z.enum(['approve', 'reject', 'cancel']),
}).strict();


const createTicketTypeSchema = z.object({
  name: z.string().trim().min(1),
  category: z.string().trim().min(1),
  description: z.string().default(''),
  priceMinor: z.number().int().min(0),
  quantity: z.number().int().positive(),
  perks: z.array(z.string()).default([]),
  visibility: z.nativeEnum(TicketVisibility),
  salesStartAt: z.coerce.date().optional(),
  salesEndAt: z.coerce.date().optional(),
}).strict();

const eventIdAndTicketIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  ticketTypeId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const updateTicketTypeSchema = z.object({
  isActive: z.boolean().optional(),
  name: z.string().trim().min(1).optional(),
  category: z.string().trim().min(1).optional(),
  description: z.string().optional(),
  priceMinor: z.number().int().min(0).optional(),
  quantity: z.number().int().positive().optional(),
  perks: z.array(z.string()).optional(),
  visibility: z.nativeEnum(TicketVisibility).optional(),
  salesStartAt: z.coerce.date().optional(),
  salesEndAt: z.coerce.date().optional(),
}).strict().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided.' }
);

export {
  getEventsQuerySchema 
  ,slugSchema,
  registrationBodySchema,
  workshopRegistrationParamsSchema,
  waitlistBodySchema,
  eventIdSchema,
  updateEventSettingsSchema,
  eventWebsiteSchema, 
  registrationFormSchema, 
  attendeeQuerySchema,
  reqistrationIdAndEventIdSchema, 
  attendeeNoteSchema, 
  bulkAttendeeSchema,
  createTicketTypeSchema, 
  eventIdAndTicketIdSchema,
  updateTicketTypeSchema
}