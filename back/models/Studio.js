const mongoose = require("mongoose");

const studioSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String, required: true },
    description: { type: String, default: "" },
    phone: { type: String, default: "" },
    email: { type: String, default: "" },
    photos: [{ type: String }],
    workdayStart: { type: String, default: "09:00" },
    workdayEnd: { type: String, default: "20:00" },
    slotStepMinutes: { type: Number, default: 30 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Studio", studioSchema);
