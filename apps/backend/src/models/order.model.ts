import mongoose, { Schema, Document, Types } from 'mongoose';
import { OrderStatus, PaymentStatus } from './types';

export interface IOrder extends Document {
  eventId: Types.ObjectId;
  orderNumber: string;
  status: OrderStatus;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  buyerName: string;
  buyerEmail: string;
  buyerUserId?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
  items: Types.ObjectId[];
}

const orderSchema = new Schema<IOrder>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },
    items: [{
      type: Schema.Types.ObjectId,
      ref: 'OrderItem',
    }],
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.PENDING,
    },
    subtotalMinor: {
      type: Number,
      required: true,
    },
    discountMinor: {
      type: Number,
      default: 0,
    },
    taxMinor: {
      type: Number,
      default: 0,
    },
    totalMinor: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    buyerName: {
      type: String,
      required: true,
    },
    buyerEmail: {
      type: String,
      required: true,
    },
    buyerUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderSchema.index({ eventId: 1, status: 1, createdAt: 1 });
orderSchema.index({ buyerEmail: 1 });

const Order = mongoose.model<IOrder>('Order', orderSchema);

export default Order;