import { Schema, model, type Document } from "mongoose";

export interface IStripeEvent extends Document {
  eventId: string;
  type: string;
  processedAt: Date;
}

const stripeEventSchema = new Schema<IStripeEvent>({
  eventId: { type: String, required: true, unique: true },
  type: { type: String, required: true },
  processedAt: { type: Date, default: Date.now },
});

export const StripeEvent = model<IStripeEvent>("StripeEvent", stripeEventSchema);
