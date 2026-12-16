import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { OrganisationRole, OrganisationCapability, OrganisationVerificationStatus } from './types';

export interface IOrganisationMember {
  organizerId: Types.ObjectId;
  role: string;
  createdAt: Date;
  assignedBy?: Types.ObjectId | null;
}

export interface IOrganisationEvent {
  eventId: Types.ObjectId;
  createdAt: Date;
  endedAt?: Date | null;
}

export interface IOrganisation {
  name: string;
  verificationStatus: OrganisationVerificationStatus
  ownerId: Types.ObjectId;
  description: string;
  logoUrl: string | null;
  logoColor: string;
  website: string | null;
  roleLabels: OrganisationRole[];
  capabilities: OrganisationCapability[];
  organisationType?: string;
  city?: string;
  contactEmail?: string;
  contactPhone?: string;
  businessEmail?: string;
  verificationNote?: string;
  address: {
    street: string;
    city: string;
    country: string;
  };
  members: IOrganisationMember[];
  events: IOrganisationEvent[];
}

const OrganisationSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: true,
    },

    verificationStatus: {
      type: String,
      enum: Object.values(OrganisationVerificationStatus),
      default: OrganisationVerificationStatus.PENDING,
      required: true,
    },

    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    organisationType: {
      type: String,
      default: null,
    },

    city: {
      type: String,
      trim: true,
      default: null,
    },

    contactEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },

    contactPhone: {
      type: String,
      trim: true,
      default: null,
    },

    businessEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },

    verificationNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: null,
    },

    logoUrl: {
      type: String,
      trim: true,
      default: null,
    },

    logoColor: {
      type: String,
      default: '#2563EB',
    },

    website: {
      type: String,
      trim: true,
      default: null,
    },

    roleLabels: {
      type: [String],
      enum: Object.values(OrganisationRole),
      default: Object.values(OrganisationRole),
    },

    capabilities: {
      type: [String],
      enum: Object.values(OrganisationCapability),
      default: [],
    },

    address: {
      street: {
        type: String,
        default: '',
      },
      city: {
        type: String,
        default: '',
      },
      country: {
        type: String,
        default: '',
      },
    },

    members: {
      type: [
        {
          organizerId: {
            type: Schema.Types.ObjectId,
            ref: 'OrganizerProfile',
            required: true,
          },
          role: {
            type: String,
            required: true,
          },
          createdAt: {
            type: Date,
            default: Date.now,
          },
          assignedBy: {
            type: Schema.Types.ObjectId,
            ref: 'OrganizerProfile',
            default: null,
          },
        },
      ],
      default: [],
    },

    events: {
      type: [
        {
          eventId: {
            type: Schema.Types.ObjectId,
            ref: 'Event',
            required: true,
          },
          createdAt: {
            type: Date,
            default: Date.now,
          },
          endedAt: {
            type: Date,
            default: null,
          },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

OrganisationSchema.index(
  { ownerId: 1 },
  { unique: true },
);

OrganisationSchema.pre('validate', function () {
  const memberIds = this.members.map(
    (member) => member.organizerId.toString(),
  );

  if (new Set(memberIds).size !== memberIds.length) {
    this.invalidate(
      'members',
      'An organizer cannot be added to the same organisation more than once.',
    );
  }

  if (this.isNew) {
    const ownerAlreadyExists = this.members.some(
      (member) => member.organizerId.toString() === this.ownerId.toString(),
    );

    if (!ownerAlreadyExists) {
      this.members.push({
        organizerId: this.ownerId,
        role: OrganisationRole.OWNER,
        createdAt: new Date(),
        assignedBy: null,
      });
    }
  }
});

export type Organisation = InferSchemaType<typeof OrganisationSchema>;

export const Organisation = model(
  'Organisation',
  OrganisationSchema,
);