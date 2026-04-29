const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: {
      type: String,
      enum: ["client", "photographer", "manager", "director", "superadmin"],
      default: "client",
    },
    phone: { type: String, default: "" },
    studioId: { type: mongoose.Schema.Types.ObjectId, ref: "Studio", default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    isActive: { type: Boolean, default: true },
    emailVerified: { type: Boolean, default: true },
    availabilityStatus: {
      type: String,
      enum: ["available", "unavailable"],
      default: "available",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", UserSchema);
