import mongoose from "mongoose";

const AnalyticsSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["page_view", "project_view", "blog_read", "resume_download"], index: true },
    slug: { type: String, index: true }
  },
  { timestamps: true }
);

// Keep analytics events for 180 days, then let MongoDB expire them so the
// collection cannot grow without bound.
AnalyticsSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export const AnalyticsEvent = mongoose.model("AnalyticsEvent", AnalyticsSchema);
