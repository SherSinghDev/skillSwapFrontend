const mongoose = require('mongoose');

const lectureSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    videoKey: { type: String, default: '' },
    videoUrl: { type: String, default: '' },
    resourceKey: { type: String, default: '' },
    resourceName: { type: String, default: '' },
    resourceUrl: { type: String, default: '' },
    durationSec: { type: Number, default: 0 },
    isFreePreview: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

const sectionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    lectures: { type: [lectureSchema], default: [] },
  },
  { _id: true }
);

const courseReviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, default: 'Student' },
    userUsername: { type: String, default: '' },
    userAvatar: { type: String, default: '' },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const courseSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, default: '', trim: true },
    description: { type: String, default: '' },
    category: { type: String, default: 'Technology', index: true },
    subCategory: { type: String, default: '', trim: true },
    level: {
      type: String,
      enum: ['Beginner', 'Intermediate', 'Advanced', 'All Levels'],
      default: 'All Levels',
    },
    language: { type: String, default: 'English' },
    thumbnail: { type: String, default: '' },
    promoVideoKey: { type: String, default: '' },
    promoVideoUrl: { type: String, default: '' },
    whatYouWillLearn: { type: [String], default: [] },
    requirements: { type: [String], default: [] },
    priceInr: { type: Number, default: 0, min: 0 },
    priceCredits: { type: Number, default: 0, min: 0 },
    status: {
      type: String,
      enum: ['draft', 'published'],
      default: 'draft',
      index: true,
    },
    sections: { type: [sectionSchema], default: [] },
    totalDurationSec: { type: Number, default: 0 },
    totalLectures: { type: Number, default: 0 },
    enrolledCount: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    reviewsCount: { type: Number, default: 0 },
    reviews: { type: [courseReviewSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Course', courseSchema);
