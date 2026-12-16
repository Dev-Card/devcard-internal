import { z } from 'zod';
import mongoose from 'mongoose';
import { 
  OrganisationRole,
  EventVisibility,
  EventCategory, 
  RegistrationMode,
  OrganisationVerificationStatus, 
 } from '../models/types';

const createOrganisationSchema = z.object({
  name: z.string().trim().min(1, 'Organisation name is required').max(150),
  description: z.string().trim().max(1000).optional().default(''),

  organisationType: z.string().trim().optional(),
  website: z.string().url().optional(),
  city: z.string().trim().optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().trim().optional(),
  businessEmail: z.string().email().optional(),
  verificationNote: z.string().trim().max(1000).optional(),
});

const organisationParamsSchema = z.object({
  organisationId: z
    .string()
    .refine((id) => mongoose.Types.ObjectId.isValid(id), {
      message: 'Invalid organisation ID',
    }),
});

const inviteOrganisationMemberSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email('Invalid email address'),
  organizerIdFromFrontend: z
    .string()
    .refine((id) => mongoose.Types.ObjectId.isValid(id), {
      message: 'Invalid organizer ID',
    }),
  role: z.nativeEnum(OrganisationRole),
});

const createEventSchema = z.object({
  slug: z.string().trim().min(1, 'Slug is required'),
  name: z.string().trim().min(1, 'Event name is required'),
  tagline: z.string().trim().min(1, 'Tagline is required'),
  customDomain: z.string().trim().nullable().default(null),
  category: z.nativeEnum(EventCategory),

  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  timezone: z.string().trim().min(1, 'Timezone is required'),

  venueName: z.string().trim().min(1, 'Venue name is required'),
  venueCity: z.string().trim().min(1, 'Venue city is required'),
  venueAddress: z.string().trim().optional().default(''),

  capacity: z.number().int().min(1, 'Capacity must be at least 1'),

  registrationCloseAt: z.coerce.date(),

  about: z.string().optional().default(''),
  highlights: z.array(z.string()).optional().default([]),

  isFree: z.boolean().optional().default(true),
  priceLabel: z.string().optional().default('Free'),

  guestRegistrationAllowed: z.boolean().optional().default(true),
  visibility: z.nativeEnum(EventVisibility).optional().default(EventVisibility.PUBLIC),
  registrationMode: z.nativeEnum(RegistrationMode).optional().default(RegistrationMode.OPEN),
});

const createEventTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Template name is required'),
  description: z.string().trim().optional().default(''),
});

const createCustomDomainSchema = z.object({
  domain: z
    .string()
    .trim()
    .min(1, 'Domain is required')
    .max(253, 'Domain must not exceed 253 characters')
    .transform((value) => value.toLowerCase())
});

const verifyDomainParamsSchema = z.object({
  organisationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  domainId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
}).strict();

const updateLocalisationSettingsSchema = z.object({
  defaultLocale: z
    .string()
    .trim()
    .min(1, 'Default locale is required')
    .optional(),

  enabledLocales: z
    .array(
      z.string().trim().min(1, 'Locale cannot be empty'),
    )
    .min(1, 'At least one locale is required')
    .optional(),

  autoTranslate: z.boolean().optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  {
    message: 'At least one localisation setting must be provided',
  },
);

const createApiKeySchema = z.object({
  name: z.string().trim().min(1, 'API key name is required'),
  scopes: z.array(z.string().trim().min(1)).optional().default([]),
});

const deleteApiKeyParamsSchema = z.object({
  organisationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    { message: 'Invalid organisation ID' },
  ),
  keyId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    { message: 'Invalid API key ID' },
  ),
});

const searchOrganisationSchema = z.object({
  query: z.string().trim().min(1, 'Search query is required'),
  search: z.string().trim().min(1, 'Search query is required').optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});

const createOrganisationJoinRequestSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(1000),
  requestedRole: z.nativeEnum(OrganisationRole),
});


const verifyOrganisationSchema = z.object({
  decision: z.nativeEnum(OrganisationVerificationStatus),
  note: z.string().trim().max(1000).optional(),
});

 const organisationJoinRequestDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  note: z.string().trim().max(1000).optional(),
});

const organisationJoinRequestParamsSchema = z.object({
  organisationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    { message: 'Invalid organisation ID' },
  ),
  requestId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    { message: 'Invalid API key ID' },
  ),
});

export {
  createOrganisationSchema,
  organisationParamsSchema,
  inviteOrganisationMemberSchema,
  createEventSchema,
  createEventTemplateSchema,
  createCustomDomainSchema,
  verifyDomainParamsSchema,
  updateLocalisationSettingsSchema,
  createApiKeySchema,
  deleteApiKeyParamsSchema,
  searchOrganisationSchema,
  createOrganisationJoinRequestSchema,
  verifyOrganisationSchema,
  organisationJoinRequestParamsSchema,
  organisationJoinRequestDecisionSchema
 }