const mongoose = require('mongoose');

const CertificateAssessmentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    certId: { type: String, required: true, index: true },
    topic: { type: String, required: true },
    category: { type: String, default: 'General' },
    level: { type: String, default: 'Intermediate' },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, default: 10 },
    passed: { type: Boolean, default: false },
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

CertificateAssessmentSchema.index({ userId: 1, certId: 1 });

module.exports = mongoose.model('CertificateAssessment', CertificateAssessmentSchema);
