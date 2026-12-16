import mongoose, { Schema, Document, Types } from 'mongoose';
import { DiscountType } from './types';

export interface IDiscountCode extends Document {
  eventId: Types.ObjectId;
  volunteerId?: Types.ObjectId;
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscountMinor?: number;
  minOrderAmountMinor?: number;
  usageLimit?: number;
  usedCount: number;
  startsAt?: Date;
  expiresAt?: Date;
  isActive: boolean;
  applicableTicketTypes: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const discountCodeSchema = new Schema<IDiscountCode>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    volunteerId: {
      type: Schema.Types.ObjectId,
      ref: 'OrganizerProfile',
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      trim: true,
    },
    discountType: {
      type: String,
      enum: Object.values(DiscountType),
      required: true,
    },
    discountValue: {
      type: Number,
      required: true,
      min: 1,
    },
    maxDiscountMinor: {
      type: Number,
      min: 1,
    },
    minOrderAmountMinor: {
      type: Number,
      min: 0,
      default: 0,
    },
    usageLimit: {
      type: Number,
      min: 1,
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    startsAt: Date,
    expiresAt: Date,
    isActive: {
      type: Boolean,
      default: true,
    },
    applicableTicketTypes: [
      {
        type: Schema.Types.ObjectId,
        ref: 'TicketType',
      },
    ],
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

discountCodeSchema.index(
  { eventId: 1, code: 1 },
  { unique: true }
);

discountCodeSchema.index({ eventId: 1, isActive: 1 });

const DiscountCode = mongoose.model<IDiscountCode>(
  'DiscountCode',
  discountCodeSchema
);

export default DiscountCode;