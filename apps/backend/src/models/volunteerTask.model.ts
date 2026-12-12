import { Schema, model, Document, Types } from 'mongoose';
import { VolunteerTaskPriority, VolunteerTaskStatus } from './types';

export interface IVolunteerTask extends Document {
  eventId: Types.ObjectId;
  title: string;
  description?: string;
  assignedTo?: Types.ObjectId;
  team?: string;
  category?: string;
  priority: VolunteerTaskPriority;
  createdBy?: string;
  status: VolunteerTaskStatus;
  dueAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const volunteerTaskSchema = new Schema<IVolunteerTask>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },

    assignedTo: {
      type: Schema.Types.ObjectId,
      ref: 'Volunteer',
    },

    team: { type: String },
    category: { type: String },

    priority: {
      type: String,
      enum: Object.values(VolunteerTaskPriority),
      default: VolunteerTaskPriority.MEDIUM,
    },

    createdBy: { type: String },

    status: {
      type: String,
      enum: Object.values(VolunteerTaskStatus),
      default: VolunteerTaskStatus.TODO,
    },

    dueAt: { type: Date },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

volunteerTaskSchema.index({ eventId: 1, status: 1 });
volunteerTaskSchema.index({ assignedTo: 1 });
volunteerTaskSchema.index({ eventId: 1, dueAt: 1 });

export const VolunteerTask =  model<IVolunteerTask>('VolunteerTask', volunteerTaskSchema);