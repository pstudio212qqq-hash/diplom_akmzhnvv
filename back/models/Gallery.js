const mongoose = require("mongoose");

const gallerySchema = new mongoose.Schema(
  {
    studioId: { type: mongoose.Schema.Types.ObjectId, ref: "Studio", required: true },
    uploaderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    originalName: { type: String, default: "" },
    contentType: { type: String, default: "" },
    relativePath: { type: String, required: true },
  },
  { timestamps: true, collection: "gallery" }
);

module.exports = mongoose.model("Gallery", gallerySchema);
