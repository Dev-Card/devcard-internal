import mongoose, { Schema, Document, Types } from 'mongoose';
import { PaymentProvider, PaymentStatus } from './types';

export interface IPayment extends Document {
  orderId: Types.ObjectId;
  provider: PaymentProvider;
  providerPaymentId?: string;
  status: PaymentStatus;
  amountMinor: number;
  currency: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    provider: {
      type: String,
      enum: Object.values(PaymentProvider),
      required: true,
    },
    providerPaymentId: String,
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.CREATED,
    },
    amountMinor: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    paidAt: Date,
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.index(
  { provider: 1, providerPaymentId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      providerPaymentId: { $type: 'string' },
    },
  }
);

paymentSchema.index({ orderId: 1, status: 1 });

const Payment = mongoose.model<IPayment>('Payment', paymentSchema);

export default Payment;