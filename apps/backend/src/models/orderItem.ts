import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IOrderItem extends Document {
  orderId: Types.ObjectId;
  ticketTypeId: Types.ObjectId;
  ticketTypeName: string;
  quantity: number;
  unitPriceMinor: number;
  totalMinor: number;
  createdAt: Date;
  updatedAt: Date;
}

const orderItemSchema = new Schema<IOrderItem>(
  {
    orderId: {
      type: Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    ticketTypeId: {
      type: Schema.Types.ObjectId,
      ref: 'TicketType',
      required: true,
    },
    ticketTypeName: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitPriceMinor: {
      type: Number,
      required: true,
      min: 0,
    },
    totalMinor: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderItemSchema.index({ orderId: 1 });
orderItemSchema.index(
  { orderId: 1, ticketTypeId: 1 },
  { unique: true }
);

const OrderItem = mongoose.model<IOrderItem>('OrderItem', orderItemSchema);

export default OrderItem;