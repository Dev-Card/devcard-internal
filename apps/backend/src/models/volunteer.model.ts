import { Schema, model, Document, Types } from 'mongoose';
import { VolunteerStatus, VolunteerSelectionStatus, IVolunteerEvaluationEntry, IVolunteerScores, VolunteerSource, VolunteerEligibility } from './types';


export interface IVolunteer extends Document {
  eventId: Types.ObjectId;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: VolunteerStatus;

  shiftId?: Types.ObjectId;
  shiftName?: string;

  tasksDone: number;
  tasksTotal: number;

  applicationId?: string;
  selectionStatus?: VolunteerSelectionStatus;
  category?: string;
  team?: string;
  isTeamLead: boolean;

  skills: string[];
  availability?: string;
  experience?: string;
  location?: string;
  motivation?: string;

  appliedAt?: Date;
  eligibility?: VolunteerEligibility;
  scores?: IVolunteerScores;
  evaluationNotes?: string;
  evaluator?: string;
  evaluatedAt?: Date;
  evaluationHistory: IVolunteerEvaluationEntry[];

  source?: VolunteerSource;

  createdAt: Date;
  updatedAt: Date;
}

const volunteerScoresSchema = new Schema<IVolunteerScores>(
  {
    experience: { type: Number, default: 0 },
    availability: { type: Number, default: 0 },
    communication: { type: Number, default: 0 },
    problemSolving: { type: Number, default: 0 },
    teamwork: { type: Number, default: 0 },
  },
  { _id: false },
);

const volunteerEvaluationEntrySchema =
  new Schema<IVolunteerEvaluationEntry>(
    {
      at: { type: Date, required: true },
      evaluator: { type: String, required: true },
      eligibility: {
        type: String,
        enum: Object.values(VolunteerEligibility),
        required: true,
      },
      decision: {
        type: String,
        enum: Object.values(VolunteerSelectionStatus),
        required: true,
      },
      scores: { type: volunteerScoresSchema },
      notes: { type: String, default: '' },
      total: { type: Number },
    },
    { _id: false },
  );

const volunteerSchema = new Schema<IVolunteer>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, default: '' },
    role: { type: String, required: true, trim: true },

    status: {
      type: String,
      enum: Object.values(VolunteerStatus),
      default: VolunteerStatus.APPLIED,
    },

    shiftId: {
      type: Schema.Types.ObjectId,
      ref: 'VolunteerShift',
    },
    shiftName: { type: String },

    tasksDone: { type: Number, default: 0, min: 0 },
    tasksTotal: { type: Number, default: 0, min: 0 },

    applicationId: { type: String },
    selectionStatus: {
      type: String,
      enum: Object.values(VolunteerSelectionStatus),
    },

    category: { type: String },
    team: { type: String },
    isTeamLead: { type: Boolean, default: false },

    skills: { type: [String], default: [] },
    availability: { type: String },
    experience: { type: String },
    location: { type: String },
    motivation: { type: String },

    appliedAt: { type: Date },
    eligibility: {
      type: String,
      enum: Object.values(VolunteerEligibility),
    },
    scores: { type: volunteerScoresSchema },
    evaluationNotes: { type: String },
    evaluator: { type: String },
    evaluatedAt: { type: Date },
    evaluationHistory: {
      type: [volunteerEvaluationEntrySchema],
      default: [],
    },

    source: {
      type: String,
      enum: Object.values(VolunteerSource),
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

volunteerSchema.index({ eventId: 1, status: 1 });
volunteerSchema.index({ eventId: 1, email: 1 });
volunteerSchema.index({ shiftId: 1 });
volunteerSchema.index({ eventId: 1, team: 1 });

export const Volunteer =  model<IVolunteer>('Volunteer', volunteerSchema);