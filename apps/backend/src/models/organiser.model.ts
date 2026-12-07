import { Schema, model, type InferSchemaType } from "mongoose";
import { OrganizerType, Role, OrganizerStatus,  } from "./types"; 

const isValidUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const OrganizerProfileSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { 
        type: String,
        required: true
    },
    organizationName: { 
        type: String,
        required: true,
        trim: true 
    },
    type: { 
      type: String,
      enum: Object.values(OrganizerType),
    },
    description: { 
        type: String,
        trim: true,
        default: null
    },
    tokenVersion: {
      type: Number, 
      required: true, 
    }, 
    website: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) => value == null || isValidUrl(value),
        message: "website must be a valid HTTP or HTTPS URL",
      },
    },
    logoUrl: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) => value == null || isValidUrl(value),
        message: "logoUrl must be a valid HTTP or HTTPS URL",
      },
    },
    role: {
      type: String, 
      enum: Object.values(Role),
      default: Role.SUPERORGANISER, 
      required: true
    }, 
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },

    githubId: {
      type: String,
      unique: true,
      sparse: true,
    },
    phoneNumber: { type: String, trim: true, default: '' },
    institution: { type: String, trim: true, default: '' },
    jobTitle: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: null },
    country: { type: String, trim: true, default: null },
    emailVerified: {type: Boolean, default: false, required: true}, 
    emailVerificationToken: {
      type: String,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      default: null,
    },
    emailVerificationLastSentAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: Object.values(OrganizerStatus),
      default: OrganizerStatus.PENDING,
      required: true,
    },
    securityPinHash: {
      type: String,
      default: null,
    },
  },
);

OrganizerProfileSchema.virtual("events", {
  ref: "Event",
  localField: "_id",
  foreignField: "organizerId",
});

export type OrganizerProfile = InferSchemaType<typeof OrganizerProfileSchema>;

export const Organizer = model("OrganizerProfile", OrganizerProfileSchema);

