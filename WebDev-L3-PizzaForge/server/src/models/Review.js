import mongoose from 'mongoose';

/** A customer's rating of a product from one of their delivered orders. */
const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pizza: { type: mongoose.Schema.Types.ObjectId, ref: 'Pizza', required: true, index: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, trim: true, maxlength: 400, default: '' },
  },
  { timestamps: true }
);

reviewSchema.index({ user: 1, pizza: 1, order: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
