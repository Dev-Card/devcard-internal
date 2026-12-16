import { z } from "zod";
import { 
  EventCategory ,
  EventVisibility,
  RegistrationMode,
  RegistrationStatus,
  CheckInStatus,
  TicketVisibility, 
  DiscountType,
  SessionRegistrationStatus, 
  SponsorStatus,
  VolunteerEligibility, 
  VolunteerStatus, 
  VolunteerSelectionStatus,
  VolunteerSource,
  VolunteerTaskPriority,
  VolunteerTaskStatus,
  CommunicationChannel,
  CertificateAudience,
  EventRole,
  BadgeStatus,
  SponsorSource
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

const eventIdAndOrderIdScehma = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  orderId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const createDiscountSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3, 'Discount code must be at least 3 characters')
      .max(30, 'Discount code cannot exceed 30 characters')
      .regex(/^[A-Za-z0-9_-]+$/, 'Invalid discount code'),

    description: z.string().trim().max(500).optional(),

    discountType: z.nativeEnum(DiscountType),

    discountValue: z.number().positive(),

    maxDiscountMinor: z.number().int().positive().optional(),

    minOrderAmountMinor: z.number().int().nonnegative().optional(),

    usageLimit: z.number().int().positive().optional(),

    startsAt: z.coerce.date().optional(),

    expiresAt: z.coerce.date().optional(),

    isActive: z.boolean().optional().default(true),

    applicableTicketTypes: z
      .array(z.string().regex(/^[0-9a-fA-F]{24}$/))
      .optional()
      .default([]),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.discountType === DiscountType.PERCENTAGE &&
      data.discountValue > 100
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discountValue'],
        message: 'Percentage discount cannot exceed 100',
      });
    }

    if (
      data.startsAt &&
      data.expiresAt &&
      data.expiresAt <= data.startsAt
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiresAt'],
        message: 'Expiry date must be after the start date',
      });
    }

    if (
      data.discountType === DiscountType.FIXED &&
      data.maxDiscountMinor !== undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['maxDiscountMinor'],
        message: 'Maximum discount is only applicable to percentage discounts',
      });
    }
  });

const eventIdAndWorkshopIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  workshopId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const eventIdAndEntryIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  entryId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const eventIdAndSessionRegistrationIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  sessionRegistrationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const checkInSchema = z.object({
  qrToken: z.string().trim().min(1, 'QR token is required'),
}).strict();


const manualCheckInSchema = z.object({
  registrationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
}).strict();

const createAgendaSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(2000).optional().default(''),
  startTime: z.coerce.date(),
  endTime: z.coerce.date(),
  location: z.string().trim().max(200).optional().default(''),
  speakerIds: z.array(
    z.string().regex(/^[0-9a-fA-F]{24}$/)
  ).optional().default([]),
  order: z.number().int().min(0),
}).strict().refine(
  (data) => data.endTime > data.startTime,
  {
    message: 'End time must be after start time.',
    path: ['endTime'],
  }
);

const createSpeakerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  designation: z.string().trim().max(150).optional().default(''),
  company: z.string().trim().max(150).optional().default(''),
  bio: z.string().trim().max(2000).optional().default(''),
  email: z.string().trim().email().optional(),
  profileImage: z.string().url().optional().or(z.literal('')),
  socialLinks: z.object({
    linkedin: z.string().url().optional().or(z.literal('')),
    twitter: z.string().url().optional().or(z.literal('')),
    website: z.string().url().optional().or(z.literal('')),
  }).optional().default({}),
}).strict();

const createWorkshopSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().max(2000).optional().default(''),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  room: z.string().trim().min(1).max(150),
  capacity: z.number().int().min(1),
}).strict().refine(
  (data) => data.endsAt > data.startsAt,
  {
    message: 'End time must be after start time.',
    path: ['endsAt'],
  }
);

const workshopRegistrationAndEventParamsSchema = z.object({
  eventId:  z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  workshopId:  z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
}).strict();

const sessionRegistrationParamsSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  sessionRegistrationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
}).strict();

const updateSessionRegistrationSchema = z.object({
  status: z.nativeEnum(SessionRegistrationStatus),
}).strict();

const createSponsorTierSchema = z.object({
  name: z.string().trim().min(2).max(100),
  priceMinor: z.number().int().min(0),
  currency: z.string().trim().length(3).optional().default('INR'),
  benefits: z.array(z.string().trim().min(1)).optional().default([]),
  displayOrder: z.number().int().min(0).optional().default(0),
}).strict();

 const createSponsorSchema = z.object({
  tierId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid tier ID'),
  name: z.string().trim().min(2).max(150),
  logoColor: z.string().trim().optional().default('#2A2A2A'),
  website: z.string().trim().url().optional().or(z.literal('')).default(''),
  description: z.string().trim().max(2000).optional().default(''),
  status: z.nativeEnum(SponsorStatus).optional().default(SponsorStatus.PROSPECT),
}).strict();

const createVolunteerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().optional().default(''),
  role: z.string().trim().optional().default('Event support'),
  shiftId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
  applicationId: z.string().optional(),
  category: z.string().optional().default('Community'),
  team: z.string().optional().default(''),
  isTeamLead: z.boolean().optional().default(false),
  skills: z.array(z.string()).optional().default([]),
  availability: z.string().optional().default(''),
  experience: z.string().optional().default(''),
  location: z.string().optional().default(''),
  motivation: z.string().optional().default(''),
}).strict();

 const updateVolunteerSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().optional(),
  role: z.string().trim().optional(),
  status: z.nativeEnum(VolunteerStatus).optional(),
  shiftId: z.string().regex(/^[0-9a-fA-F]{24}$/).nullable().optional(),
  applicationId: z.string().optional(),
  selectionStatus: z.nativeEnum(VolunteerSelectionStatus).optional(),
  category: z.string().optional(),
  team: z.string().optional(),
  isTeamLead: z.boolean().optional(),
  skills: z.array(z.string()).optional(),
  availability: z.string().optional(),
  experience: z.string().optional(),
  location: z.string().optional(),
  motivation: z.string().optional(),
  appliedAt: z.coerce.date().optional(),
  eligibility: z.nativeEnum(VolunteerEligibility).optional(),
  scores: z.object({
    experience: z.number().min(0),
    availability: z.number().min(0),
    communication: z.number().min(0),
    problemSolving: z.number().min(0),
    teamwork: z.number().min(0),
  }).strict().optional(),
  evaluationNotes: z.string().optional(),
  evaluator: z.string().optional(),
  evaluatedAt: z.coerce.date().optional(),
  evaluationHistory: z.array(z.object({
    at: z.coerce.date(),
    evaluator: z.string(),
    eligibility: z.nativeEnum(VolunteerEligibility),
    decision: z.nativeEnum(VolunteerSelectionStatus),
    scores: z.object({
      experience: z.number(),
      availability: z.number(),
      communication: z.number(),
      problemSolving: z.number(),
      teamwork: z.number(),
    }).optional(),
    notes: z.string().optional(),
    total: z.number().optional(),
  }).strict()).optional(),
  source: z.nativeEnum(VolunteerSource).optional(),
}).strict().refine((data) => Object.keys(data).length > 0, {
  message: 'At least one field is required',
});

const eventIdAndVolunteerIdSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  volunteerId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
}).strict();

const createVolunteerShiftSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(2, 'Shift name must contain at least 2 characters')
      .max(100, 'Shift name cannot exceed 100 characters'),

    startAt: z.coerce.date(),

    endAt: z.coerce.date(),

    capacity: z
      .number()
      .int('Capacity must be an integer')
      .min(1, 'Capacity must be at least 1'),

    location: z
      .string()
      .trim()
      .max(200, 'Location cannot exceed 200 characters')
      .optional()
      .default(''),
  })
  .refine(
    (data) => data.endAt > data.startAt,
    {
      message: 'End time must be after start time',
      path: ['endAt'],
    },
  );

const createVolunteerTaskSchema = z
  .strictObject({
    title: z
      .string()
      .trim()
      .min(2, 'Task title must contain at least 2 characters')
      .max(150, 'Task title cannot exceed 150 characters'),

    description: z
      .string()
      .trim()
      .max(1000, 'Description cannot exceed 1000 characters')
      .optional()
      .default(''),

    assignedTo: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid volunteer ID')
      .optional(),

    team: z.string().trim().max(100).optional(),

    category: z.string().trim().max(100).optional(),

    priority: z
      .nativeEnum(VolunteerTaskPriority)
      .optional()
      .default(VolunteerTaskPriority.MEDIUM),

    dueAt: z.coerce.date().optional(),
  });

const eventIdAndTaskIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  taskId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const updateVolunteerTaskSchema = z
  .strictObject({
    title: z.string().trim().min(2).max(150).optional(),

    description: z.string().trim().max(1000).optional(),

    assignedTo: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, 'Invalid volunteer ID')
      .optional(),

    team: z.string().trim().max(100).optional(),

    category: z.string().trim().max(100).optional(),

    priority: z.nativeEnum(VolunteerTaskPriority).optional(),

    status: z.nativeEnum(VolunteerTaskStatus).optional(),

    dueAt: z.coerce.date().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field is required to update the volunteer task',
  });

const createCommunicationSchema = z
  .strictObject({
    channel: z
      .nativeEnum(CommunicationChannel)
      .optional()
      .default(CommunicationChannel.EMAIL),

    subject: z
      .string()
      .trim()
      .min(2, 'Subject must contain at least 2 characters')
      .max(200, 'Subject cannot exceed 200 characters'),

    preview: z
      .string()
      .trim()
      .max(500, 'Preview cannot exceed 500 characters')
      .optional()
      .default(''),

    audience: z
      .string()
      .trim()
      .min(1, 'Audience is required')
      .max(200, 'Audience cannot exceed 200 characters'),
  });

const createCertificateTemplateSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, 'Template name must contain at least 2 characters')
    .max(100, 'Template name cannot exceed 100 characters'),

  type: z
    .string()
    .trim()
    .min(2, 'Template type must contain at least 2 characters')
    .max(100, 'Template type cannot exceed 100 characters'),
});

const eventIdAndCertificateIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  certificateId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const generateCertificatesSchema = z.strictObject({
  templateId: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid template ID'),

  audience: z.nativeEnum(CertificateAudience),
});

const createBadgePrintJobSchema = z.strictObject({
  printer: z
    .string()
    .trim()
    .min(2, 'Printer name must contain at least 2 characters')
    .max(100, 'Printer name cannot exceed 100 characters'),

  total: z
    .number()
    .int('Total must be an integer')
    .min(1, 'Total must be at least 1'),
});

const createSpeakerApplicationSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .max(254, 'Email address is too long')
    .email('Enter a valid email address'),
  phone: z.string().trim().max(30).optional().default(''),
  company: z.string().trim().max(150).optional().default(''),
  role: z.nativeEnum(EventRole).optional().default(EventRole.SPEAKER),
  topic: z.string().trim().min(1, 'Topic is required').max(200),
  format: z.string().trim().min(1).max(50).optional().default('Talk'),
  bio: z.string().trim().max(2000).optional().default(''),
  website: z.string().trim().url('Enter a valid website URL').optional().or(z.literal('')).default(''),
  linkedin: z.string().trim().url('Enter a valid LinkedIn URL').optional().or(z.literal('')).default(''),
});

const createSponsorApplicationSchema = z.object({
  company: z.string().trim().min(1, 'Company name is required').max(150),
  contactName: z.string().trim().min(1, 'Contact name is required').max(150),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required')
    .max(254, 'Email address is too long')
    .email('Enter a valid email address'),
  phone: z.string().trim().max(30).optional().default(''),
  website: z
    .string()
    .trim()
    .url('Enter a valid website URL')
    .optional()
    .or(z.literal(''))
    .default(''),
  description: z.string().trim().max(2000).optional().default(''),
  budget: z.string().trim().max(100).optional().default(''),
  source: z.nativeEnum(SponsorSource).default(SponsorSource.PUBLIC_FORM).optional()
});

const addEventRoleSchema = z.object({
  organizerId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
  role: z.nativeEnum(EventRole),
});

const deleteEventRoleParamsSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
  organizerId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
});

const eventMemberParamsSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
  memberId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
});

const updateEventMemberRoleSchema = z.object({
  role: z.nativeEnum(EventRole),
});


const eventIdAndSessionIdSchema = z.strictObject({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID',
  ),
  sessionId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid request ID',
  ),
});

const updateAgendaSessionSchema = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  startTime: z.coerce.date().optional(),
  endTime: z.coerce.date().optional(),
  location: z.string().trim().optional(),
  speakerIds: z.array(z.string().trim().min(1)).optional(),
  order: z.number().int().min(0).optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided' },
);

const updateSpeakerFormSchema = z.object({
  enabled: z.boolean().optional(),
  headline: z.string().trim().min(1).optional(),
  description: z.string().trim().min(1).optional(),
  deadline: z.coerce.date().nullable().optional(),
  tracks: z.array(z.string().trim().min(1)).optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided' },
);

const speakerInvitationSchema = z.object({
  applicationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
});

const speakerApplicationParamsSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
  applicationId:z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
});

const updateSponsorFormSchema = z.object({
  enabled: z.boolean().optional(),
  headline: z.string().trim().min(1).optional(),
  description: z.string().trim().min(1).optional(),
  deadline: z.coerce.date().nullable().optional(),
  lookingFor: z.string().optional(),
  contactEmail: z.string().email().nullable().optional(),
}).refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided' },
);

const sponsorApplicationParamsSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
  applicationId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
});

const createAgendaTrackSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().optional(),
  color: z.string().trim().optional(),
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});


const communicationTestSchema = z.object({
  channel: z.literal('EMAIL').optional(),
  subject: z.string().trim().min(1, 'Subject is required'),
  body: z.string().trim().optional(),
  preview: z.string().trim().optional(),
}).refine(
  (data) => Boolean(data.body || data.preview),
  {
    message: 'Message is required',
    path: ['body'],
  },
);

const communicationParamsSchema = z.object({
  eventId: z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
  communicationId:z.string().refine(
    (id) => mongoose.Types.ObjectId.isValid(id),
    'Invalid event ID'),
});


const objectList = z.array(z.record(z.string(), z.unknown())).max(200);

const createBadgeDesignSchema = z.object({
  name: z.string().trim().min(1, 'Badge name is required').max(120),
  description: z.string().trim().max(500).default(''),
  layout: z.string().trim().min(1, 'Badge layout is required').max(60),
  accent: z.string().trim().min(1, 'Accent colour is required').max(32),
  fields: objectList.default([]),
  footer: z.string().trim().max(300).default(''),
  backgroundImage: z.string().max(2_000_000).optional(),
  backgroundPreset: z.string().trim().max(60).optional(),
  canvasFields: objectList.optional(),
  canvasWidth: z.coerce.number().optional(),
  canvasHeight: z.coerce.number().optional(),
  previewAttendeeId: z.string().trim().max(100).optional(),
  previewAttendeeName: z.string().trim().max(200).optional(),
  status: z.nativeEnum(BadgeStatus).default(BadgeStatus.ACTIVE),
});


const venueSchema = z.object({
  name: z.string().trim(),
  venueType: z.string().trim(),
  address: z.string().trim(),
  city: z.string().trim(),
  mapUrl: z.string().trim(),
  latitude: z.number(),
  longitude: z.number(),
  capacity: z.number().min(0),
  accessibility: z.string(),
  contactName: z.string(),
  contactEmail: z.string().email().or(z.literal('')),
  contactPhone: z.string(),
  notes: z.string(),
  mapPreset: z.string(),
  mapVisible: z.boolean(),
  mapLabel: z.string(),

  buildings: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      label: z.string().optional(),
      floors: z.number().int().min(1),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
      sortOrder: z.number().default(0),
    }),
  ),

  areas: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      kind: z.string().min(1),
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
      z: z.number().optional(),
      depth: z.number().optional(),
      layer: z.number().optional(),
      rotation: z.number().optional(),
      capacity: z.number().min(0).optional(),
      notes: z.string().optional(),
      buildingId: z.string().nullable().optional(),
      floor: z.number().int().optional(),
    }),
  ),
}).partial().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: 'At least one venue field must be provided',
  },
);


export {
  getEventsQuerySchema,
  slugSchema,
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
  updateTicketTypeSchema, 
  eventIdAndOrderIdScehma,
  createDiscountSchema, 
  eventIdAndSessionRegistrationIdSchema, 
  eventIdAndEntryIdSchema, 
  checkInSchema,
  manualCheckInSchema, 
  createAgendaSchema, 
  createSpeakerSchema,
  createWorkshopSchema, 
  workshopRegistrationAndEventParamsSchema,
  sessionRegistrationParamsSchema,
  updateSessionRegistrationSchema,
  createSponsorTierSchema,
  createSponsorSchema,
  createVolunteerSchema,
  eventIdAndVolunteerIdSchema,
  updateVolunteerSchema,
  createVolunteerShiftSchema,
  createVolunteerTaskSchema,
  eventIdAndTaskIdSchema,
  updateVolunteerTaskSchema,
  createCommunicationSchema,
  eventIdAndCertificateIdSchema,
  generateCertificatesSchema,
  createBadgePrintJobSchema,
  createSpeakerApplicationSchema,
  createSponsorApplicationSchema,
  addEventRoleSchema,
  deleteEventRoleParamsSchema,
  eventMemberParamsSchema,
  updateEventMemberRoleSchema,
  eventIdAndSessionIdSchema,
  updateAgendaSessionSchema,
  updateSpeakerFormSchema,
  speakerInvitationSchema,
  speakerApplicationParamsSchema,
  updateSponsorFormSchema,
  sponsorApplicationParamsSchema,
  createAgendaTrackSchema,
  communicationTestSchema,
  communicationParamsSchema,
  createBadgeDesignSchema,
  venueSchema
}