import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ISpeaker extends Document {
  eventId: Types.ObjectId;
  name: string;
  designation: string;
  company: string;
  bio: string;
  email?: string;
  profileImage?: string;
  socialLinks: {
    linkedin?: string;
    twitter?: string;
    website?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const speakerSchema = new Schema<ISpeaker>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    designation: {
      type: String,
      default: '',
      trim: true,
    },

    company: {
      type: String,
      default: '',
      trim: true,
    },

    bio: {
      type: String,
      default: '',
      trim: true,
    },

    email: {
      type: String,
      lowercase: true,
      trim: true,
    },

    profileImage: {
      type: String,
      default: '',
    },

    socialLinks: {
      linkedin: {
        type: String,
        default: '',
      },
      twitter: {
        type: String,
        default: '',
      },
      website: {
        type: String,
        default: '',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

speakerSchema.index({ eventId: 1, name: 1 });

const Speaker = mongoose.model<ISpeaker>('Speaker', speakerSchema);

export default Speaker;