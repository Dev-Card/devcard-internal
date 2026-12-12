import { Schema, model, Document, Types } from 'mongoose';

export interface IVolunteerFormConfig extends Document {
  eventId: Types.ObjectId;
  enabled: boolean;
  headline: string;
  description: string;
  deadline?: Date;
  capacity: number;
  categories: string[];
  createdAt: Date;
  updatedAt: Date;
}

const volunteerFormConfigSchema = new Schema<IVolunteerFormConfig>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      unique: true,
    },
    enabled: { type: Boolean, default: false },
    headline: { type: String, default: '' },
    description: { type: String, default: '' },
    deadline: { type: Date },
    capacity: { type: Number, default: 0, min: 0 },
    categories: { type: [String], default: [] },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const VolunteerForm =  model<IVolunteerFormConfig>(
  'VolunteerFormConfig',
  volunteerFormConfigSchema,
);