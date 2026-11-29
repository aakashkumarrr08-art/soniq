import mongoose from "mongoose";

const licensingPolicySchema = new mongoose.Schema(
  {
    playbackMode: {
      type: String,
      enum: ["admin_control", "auto_licensing"],
      default: "admin_control", // Mode 1: Full Admin Control vs Mode 2: Automatic Licensing
      required: true,
    },
    operatingModel: {
      type: String,
      enum: ["non_commercial", "commercial", "hybrid"],
      default: "non_commercial",
      required: true,
    },
    killSwitchEnabled: {
      type: Boolean,
      default: false, // When true, all automated licensing approvals are halted immediately
    },
    autoApprovalEnabled: {
      type: Boolean,
      default: false, // Default false until administrator authorizes production rollout
    },
    minConfidenceThreshold: {
      type: Number,
      default: 0.85,
      min: 0.5,
      max: 1.0,
    },
    allowedLicenceTypes: [
      {
        type: String,
        trim: true,
      },
    ],
    strictNoCommercialAttribution: {
      type: Boolean,
      default: true,
    },
    commercialTransitionTriggered: {
      type: Boolean,
      default: false,
    },
    commercialTransitionAt: {
      type: Date,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

licensingPolicySchema.statics.getOrCreatePolicy = async function () {
  let policy = await this.findOne();
  if (!policy) {
    policy = await this.create({
      playbackMode: "admin_control",
      operatingModel: "non_commercial",
      killSwitchEnabled: false,
      autoApprovalEnabled: false,
      minConfidenceThreshold: 0.85,
      allowedLicenceTypes: [
        "CC BY",
        "CC BY-SA",
        "CC BY-NC",
        "CC BY-NC-SA",
        "CC BY-ND",
        "CC BY-NC-ND",
        "Public Domain Mark",
      ],
      strictNoCommercialAttribution: true,
    });
  } else if (!policy.playbackMode) {
    policy.playbackMode = "admin_control";
    await policy.save();
  }
  return policy;
};

export const LicensingPolicy = mongoose.model("LicensingPolicy", licensingPolicySchema);
