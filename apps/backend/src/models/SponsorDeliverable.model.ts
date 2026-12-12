import mongoose, { Document, Schema, Types } from 'mongoose';

export enum DeliverableStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export interface ISponsorDeliverable extends Document {
  sponsorId: Types.ObjectId;
  title: string;
  status: DeliverableStatus;
  dueAt?: Date;
  order: number;
}

const sponsorDeliverableSchema = new Schema<ISponsorDeliverable>(
  {
    sponsorId: {
      type: Schema.Types.ObjectId,
      ref: 'Sponsor',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: Object.values(DeliverableStatus),
      default: DeliverableStatus.PENDING,
    },
    dueAt: {
      type: Date,
      default: null,
    },
    order: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    versionKey: false,
  }
);

sponsorDeliverableSchema.index({ sponsorId: 1, order: 1 });

export const SponsorDeliverable =  mongoose.model<ISponsorDeliverable>(
  'SponsorDeliverable',
  sponsorDeliverableSchema
);