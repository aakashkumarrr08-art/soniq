import mongoose from "mongoose";

const licensingAuditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: [
        "auto_approval",
        "manual_approval",
        "manual_restriction",
        "auto_restriction",
        "evaluation_recorded",
        "commercial_revocation",
        "kill_switch_toggled",
        "policy_updated",
        "playback_mode_switched",
      ],
      required: true,
      index: true,
    },
    trackId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Song",
      default: null,
      index: true,
    },
    trackTitle: {
      type: String,
      default: "",
    },
    artistName: {
      type: String,
      default: "",
    },
    previousStatus: {
      type: String,
      default: "",
    },
    newStatus: {
      type: String,
      default: "",
    },
    decision: {
      type: String,
      default: "",
    },
    confidenceScore: {
      type: Number,
      default: 0,
    },
    ruleVersion: {
      type: String,
      default: "vasufy-ai-licensing-v1.0",
    },
    reasons: [{ type: String }],
    explanation: {
      type: String,
      default: "",
    },
    evidenceUrl: {
      type: String,
      default: "",
    },
    licenceDeedUrl: {
      type: String,
      default: "",
    },
    actor: {
      type: String,
      default: "vasufy_ai_engine", // or user email / ID
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

licensingAuditLogSchema.index({ createdAt: -1 });
licensingAuditLogSchema.index({ action: 1, createdAt: -1 });

export const LicensingAuditLog = mongoose.model("LicensingAuditLog", licensingAuditLogSchema);
