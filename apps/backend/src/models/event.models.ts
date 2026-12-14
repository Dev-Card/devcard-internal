import mongoose, {Schema, type Document, type Types } from 'mongoose';
import { EventCategory, EventStatus, EventVisibility, RegistrationMode , EventRole} from './types';

//Need to add registrations model , Approved,Tickets sold 
export interface IEvent extends Document {
  organiserId: Types.ObjectId;
  organisationId: Types.ObjectId
  slug: string;
  name: string;
  tagline: string;
  category: EventCategory;

  startsAt: Date;
  endsAt: Date;
  timezone: string;

  venueName: string;
  venueCity: string;
  venueAddress: string;

  status: EventStatus;
  registrationMode: RegistrationMode;

  capacity: number;
  registeredCount: number;

  priceLabel: string;
  isFree: boolean;
  featured: boolean;

  coverFrom: string;
  coverTo: string;

  checkInOpen: boolean;
  about: string;
  highlights: string[];

  registrationCloseAt: Date;
  guestRegistrationAllowed: boolean;

  createdAt: Date;
  updatedAt: Date;

  isVerified: boolean; 
  registrationForm : Types.ObjectId;
  registrations : Types.ObjectId
  workshops : Types.ObjectId[]
  visibility: EventVisibility;
  roles: {
    organizerId: Types.ObjectId;
    role: EventRole;
    createdAt: Date;
    updatedAt: Date;
    assignedBy?: Types.ObjectId;
  }[];

  customDomain: string; 
  locale: string; 
  website: {
    theme: {
      primaryColor: string;
      backgroundColor: string;
      fontFamily: string;
    };
    sections: {
      type: string;
      label: string;
      enabled: boolean;
      order: number;
    }[];
    lastPublishedAt?: Date | null;
  };
}

const eventSchema = new Schema<IEvent>(
  {
    organisationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organisation',
      required: true,
    },

    organiserId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
      required: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    tagline: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      enum: Object.values(EventCategory),
      required: true,
    },

    startsAt: {
      type: Date,
      required: true,
    },

    endsAt: {
      type: Date,
      required: true,
    },

    timezone: {
      type: String,
      required: true,
    },

    venueName: {
      type: String,
      required: true,
    },

    venueCity: {
      type: String,
      required: true,
    },

    venueAddress: {
      type: String,
      default: '',
    },

    status: {
      type: String,
      enum: Object.values(EventStatus),
      default: EventStatus.DRAFT,
    },

    registrationMode: {
      type: String,
      enum: Object.values(RegistrationMode),
      default: RegistrationMode.OPEN,
    },
    visibility: {
      type: String,
      enum: Object.values(EventVisibility),
      default: EventVisibility.PUBLIC,
    },
    roles: [
      {
        organizerId: {
          type: Schema.Types.ObjectId,
          ref: 'OrganizerProfile',
          required: true,
        },
        role: {
          type: String,
          enum: Object.values(EventRole),
          required: true,
        },
      },
    ],

    capacity: {
      type: Number,
      required: true,
      min: 1
    },

    customDomain: {
      type: String, 
      required: true, 
      default: null
    }, 
    locale:  {
      type: String, 
      required: true, 
      default: 'en-IN',
      trim: true
    }, 

    registeredCount: {
      type: Number,
      default: 0,
    },

    priceLabel: {
      type: String,
      default: 'Free',
    },

    isFree: {
      type: Boolean,
      default: true,
    },

    featured: {
      type: Boolean,
      default: false,
    },

    coverFrom: {
      type: String,
      default: '#0A0A0A',
    },

    coverTo: {
      type: String,
      default: '#3D3D3D',
    },

    checkInOpen: {
      type: Boolean,
      default: false,
    },

    about: {
      type: String,
      default: '',
    },

    highlights: {
      type: [String],
      default: [],
    },

    registrationCloseAt: {
      type: Date,
      required: true,
    },

    guestRegistrationAllowed: {
      type: Boolean,
      default: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    registrationForm: {
      type: Schema.Types.ObjectId,
      ref: 'RegistrationForm',
      default: null,
    },
    registrations: {
      type: Schema.Types.ObjectId,
      ref: 'Registration',
      default: null,
    },
    workshops: {
      type: [Schema.Types.ObjectId],
      ref: 'Workshop',
      default: [],
    },
    website: {
      theme: {
        primaryColor: {
          type: String,
          default: '#2563EB',
        },
        backgroundColor: {
          type: String,
          default: '#FFFFFF',
        },
        fontFamily: {
          type: String,
          default: 'Inter',
        },
      },
      sections: [
        {
          type: {
            type: String,
            required: true,
          },
          label: {
            type: String,
            required: true,
          },
          enabled: {
            type: Boolean,
            default: true,
          },
          order: {
            type: Number,
            required: true,
          },
        },
      ],
      lastPublishedAt: {
        type: Date,
        default: null,
      },
    },

  },
  {
    timestamps: true,
    versionKey: false,
  }
);

eventSchema.pre('validate', function () {
  if (
    this.isNew &&
    !this.roles.some((m) => m.organizerId.toString() === this.organiserId.toString())
  ) {
    this.roles.push({
      organizerId: this.organiserId,
      role: EventRole.OWNER,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
});

eventSchema.index({ organisationId: 1, startsAt: 1 });
eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ featured: 1 })

const Event = mongoose.model<IEvent>('Event', eventSchema);

export default Event;
