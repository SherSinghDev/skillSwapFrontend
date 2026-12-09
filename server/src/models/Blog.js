const mongoose = require('mongoose');

const BlogSectionSchema = new mongoose.Schema(
  {
    heading: { type: String, trim: true },
    subheading: { type: String, trim: true },
    image: { type: String, trim: true },
    imageCaption: { type: String, trim: true },
    paragraphs: { type: [String], default: [] },
    quote: { type: String, trim: true },
    keyPointsTitle: { type: String, trim: true },
    keyTakeaways: { type: [String], default: undefined },
  },
  { _id: false }
);

const BlogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    excerpt: { type: String, required: true, trim: true },
    category: { type: String, default: 'Skill Exchange', trim: true },
    categoryColor: { type: String, default: '#4F46E5', trim: true },
    coverImage: { type: String, default: '' },
    author: {
      name: { type: String, default: 'Leteski Team', trim: true },
      role: { type: String, default: 'Community Guide', trim: true },
      avatar: { type: String, default: '' },
    },
    publishedAt: { type: String, default: '' },
    readTime: { type: String, default: '5 min read', trim: true },
    tags: { type: [String], default: [] },
    featured: { type: Boolean, default: false },
    seoTitle: { type: String, trim: true },
    seoDescription: { type: String, trim: true },
    seoKeywords: { type: String, trim: true },
    seoSchema: { type: String },
    content: { type: [BlogSectionSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Blog || mongoose.model('Blog', BlogSchema);
