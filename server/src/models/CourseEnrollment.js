const mongoose = require('mongoose');

const lectureNoteSchema = new mongoose.Schema(
  {
    lectureId: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    timestampSec: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const courseEnrollmentSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cashfree', 'credits', 'free'],
      default: 'cashfree',
    },
    paymentOrderId: { type: String, default: null },
    amountInr: { type: Number, default: 0 },
    creditsPaid: { type: Number, default: 0 },
    teacherShareInr: { type: Number, default: 0 },
    platformFeeInr: { type: Number, default: 0 },
    completedLectureIds: { type: [String], default: [] },
    progressPercent: { type: Number, default: 0, min: 0, max: 100 },
    lastWatchedLectureId: { type: String, default: '' },
    lastPositionSec: { type: Number, default: 0 },
    completedAt: { type: Date, default: null },
    notes: { type: [lectureNoteSchema], default: [] },
  },
  { timestamps: true }
);

courseEnrollmentSchema.index({ courseId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('CourseEnrollment', courseEnrollmentSchema);
