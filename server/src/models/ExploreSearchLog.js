const mongoose = require('mongoose');

const ExploreSearchLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    userName: { type: String, default: 'Guest' },
    userEmail: { type: String, default: '' },
    query: { type: String, required: true, trim: true, index: true },
    normalizedQuery: { type: String, required: true, lowercase: true, trim: true, index: true },
    activeTab: {
      type: String,
      enum: ['teachers', 'learners', 'both'],
      default: 'teachers',
    },
    category: { type: String, default: 'All' },
    subcategory: { type: String, default: 'All' },
    level: { type: String, default: 'Any' },
    minRating: { type: Number, default: 0 },
    sortBy: { type: String, default: 'Newest' },
    resultsCount: { type: Number, default: 0 },
    platform: { type: String, default: 'unknown' },
  },
  { timestamps: true }
);

ExploreSearchLogSchema.index({ createdAt: -1 });
ExploreSearchLogSchema.index({ userId: 1, normalizedQuery: 1, createdAt: -1 });

module.exports = mongoose.model('ExploreSearchLog', ExploreSearchLogSchema);
