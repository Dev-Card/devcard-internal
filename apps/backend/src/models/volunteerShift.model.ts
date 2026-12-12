import { Schema, model, Document, Types } from 'mongoose';

export interface IVolunteerShift extends Document {
  eventId: Types.ObjectId;
  name: string;
  startAt: Date;
  endAt: Date;
  capacity: number;
  assignedCount: number;
  location: string;
  team?: string;
  teamLead?: string;
  createdAt: Date;
  updatedAt: Date;
}

const volunteerShiftSchema = new Schema<IVolunteerShift>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 1 },
    assignedCount: { type: Number, default: 0, min: 0 },
    location: { type: String, default: '' },
    team: { type: String },
    teamLead: { type: String },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

volunteerShiftSchema.index({ eventId: 1, startAt: 1 });

export const VolunteerShift =  model<IVolunteerShift>(
  'VolunteerShift',
  volunteerShiftSchema,
);