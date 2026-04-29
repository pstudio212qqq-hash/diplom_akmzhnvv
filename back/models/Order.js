const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    studioId: { type: mongoose.Schema.Types.ObjectId, ref: "Studio", required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    serviceName: { type: String, default: "" },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    photographerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    price: { type: Number, default: 0 },
    status: {
      type: String,
      enum: [
        "new",
        "waiting_payment",
        "paid",
        "not_started",
        "assigned",
        "in_progress",
        "completed",
        "cancelled",
        "archived",
      ],
      default: "new",
    },
    paymentStatus: {
      type: String,
      enum: ["waiting_payment", "paid", "cancelled"],
      default: "waiting_payment",
    },
    comment: { type: String, default: "" },
    result: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
