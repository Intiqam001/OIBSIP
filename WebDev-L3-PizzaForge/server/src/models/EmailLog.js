import mongoose from 'mongoose';

/** Every email the app sends is logged here.
 *  In "local" email mode this is the inbox you open in the browser (no email account needed). */
const emailLogSchema = new mongoose.Schema(
  {
    to: { type: String, required: true, lowercase: true, index: true },
    subject: { type: String, required: true },
    html: { type: String, required: true },
    type: { type: String, default: 'general' }, // verify | reset | low-stock | order | test
    transport: { type: String, enum: ['local', 'smtp'], default: 'local' },
    status: { type: String, enum: ['delivered-local', 'sent', 'failed'], default: 'delivered-local' },
    error: String,
  },
  { timestamps: true }
);

export const EmailLog = mongoose.model('EmailLog', emailLogSchema);
