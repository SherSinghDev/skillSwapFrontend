const mongoose = require('mongoose');

const PromotionSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['profile', 'class'], required: true },
    targetId: { type: String, required: true },
    targetTitle: { type: String, default: '' },
    targetSubtitle: { type: String, default: '' },
    targetImage: { type: String, default: '' },
    targetCategory: { type: String, default: '' },

    planId: { type: String, enum: ['boost', 'spotlight', 'premium'], required: true },
    planVersion: { type: String, default: 'v1' },
    planName: { type: String, required: true },
    durationDays: { type: Number, required: true },
    placements: [{ type: String }],
    amountInr: { type: Number, required: true },
    amountPaise: { type: Number, required: true },

    status: {
      type: String,
      enum: ['pending', 'live', 'paused', 'completed', 'cancelled', 'expired'],
      default: 'pending',
    },
    paymentReference: { type: String, default: '' },
    startsAt: { type: Date },
    endsAt: { type: Date },
    remainingMsFrozen: { type: Number, default: 0 },
    eligibilityFrozen: { type: Boolean, default: false },
    pauseReason: { type: String, default: '' },
    refundReviewQueued: { type: Boolean, default: false },
    refundReason: { type: String, default: '' },
    pauseHistory: [
      {
        action: { type: String },
        reason: { type: String },
        by: { type: String, default: 'system' },
        at: { type: Date, default: Date.now },
      },
    ],
    lastServedAt: { type: Date, default: null },
    lastClickedAt: { type: Date, default: null },
    conversionRefs: { type: [String], default: [] },

    impressions: { type: Number, default: 0 },
    clicks: { type: Number, default: 0 },
    conversions: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Promotion', PromotionSchema);
