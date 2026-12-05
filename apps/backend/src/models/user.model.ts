import { Schema, model, type InferSchemaType  } from "mongoose";
import {Role} from './index'

const isValidUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const commonOptions = {
  versionKey: false,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
};

const UserSchema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    username: { 
        type: String,
        required: true,
        unique: true,
        trim: true 
    },
    displayName: { 
        type: String,
        required: true,
        trim: true
    },
    bio: { 
        type: String,
        trim: true,
        default: null
    },
    pronouns: { 
        type: String,
        trim: true,
        default: null
    },
    role: { 
        type: String,
        default: null 
    },
    authRole: {
      type: String,
      enum: Object.values(Role),
      default: Role.USER,
      required: true,
    },
    company: { 
        type: String,
        trim: true,
         default: null
        },
    avatarUrl: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator: (value: string | null) => value == null || isValidUrl(value),
        message: "avatarUrl must be a valid HTTP or HTTPS URL",
      },
    },
    accentColor: {
      type: String,
      default: "#6366f1",
      validate: {
        validator: (value: string) => /^#(?:[0-9a-fA-F]{3}){1,2}$/.test(value),
        message: "accentColor must be a valid hex color",
      },
    },
    emailVerified: { 
        type: Boolean,
        default: false 
    },
    phoneNumber: { 
        type: String,
        trim: true,
        default: null
    },
    lastSignInAt: { 
        type: Date,
        default: null
    },
    isActive: { type: Boolean, default: false },
  },
);

UserSchema.index(
  { phoneNumber: 1 },
  { unique: true, partialFilterExpression: { phoneNumber: { $type: "string" } } },
);
export type UserProfile = InferSchemaType<typeof UserSchema>;

export const User =  model("UserProfile", UserSchema)