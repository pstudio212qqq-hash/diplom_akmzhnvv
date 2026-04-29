const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");

const Gallery = require("../models/Gallery");
const Studio = require("../models/Studio");

const UPLOAD_ROOT = path.resolve(__dirname, "..", "uploads", "gallery");
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png"]);
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png"]);

const getDirectorStudio = async (directorId) => {
  const studio = await Studio.findOne({ ownerId: directorId });
  if (!studio) {
    const error = new Error("Сначала заполните данные фотостудии");
    error.statusCode = 400;
    throw error;
  }
  return studio;
};

const resolveExtension = (file) => {
  const extension = path.extname(file.originalname || "").toLowerCase();
  if (ALLOWED_EXTENSIONS.has(extension)) {
    return extension;
  }
  if (file.mimetype === "image/jpeg") return ".jpg";
  if (file.mimetype === "image/png") return ".png";
  return "";
};

const buildPhotoResponse = (photo, studioName) => {
  const data = photo.toObject ? photo.toObject() : { ...photo };
  if (data.relativePath) {
    data.url = `/uploads/${data.relativePath.replace(/\\/g, "/")}`;
  }
  if (studioName) {
    data.studioName = studioName;
  }
  return data;
};

exports.getGallery = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 150, 500);
    const filter = {};
    if (req.query.studioId) {
      filter.studioId = req.query.studioId;
    }

    const photos = await Gallery.find(filter).sort({ createdAt: -1 }).limit(limit);
    if (!photos.length) {
      return res.json([]);
    }

    const studioIds = Array.from(
      new Set(photos.map((photo) => photo.studioId.toString()))
    );
    const studios = await Studio.find({ _id: { $in: studioIds } }).select("_id name");
    const studioMap = new Map(studios.map((studio) => [studio._id.toString(), studio.name]));

    const response = photos.map((photo) =>
      buildPhotoResponse(photo, studioMap.get(photo.studioId.toString()))
    );
    res.json(response);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getMyGallery = async (req, res) => {
  try {
    const studio = await getDirectorStudio(req.user.id);
    const photos = await Gallery.find({ studioId: studio._id }).sort({ createdAt: -1 });
    res.json(photos.map((photo) => buildPhotoResponse(photo)));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.uploadPhoto = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Файл обязателен" });
    }
    if (!ALLOWED_TYPES.has(req.file.mimetype)) {
      return res.status(400).json({ message: "Разрешены только JPG и PNG" });
    }

    const extension = resolveExtension(req.file);
    if (!extension) {
      return res.status(400).json({ message: "Разрешены только JPG и PNG" });
    }

    const studio = await getDirectorStudio(req.user.id);
    const studioDir = path.join(UPLOAD_ROOT, studio._id.toString());
    await fs.mkdir(studioDir, { recursive: true });

    const filename = `${crypto.randomUUID()}${extension}`;
    const filePath = path.join(studioDir, filename);
    await fs.writeFile(filePath, req.file.buffer);

    const relativePath = path.posix.join("gallery", studio._id.toString(), filename);
    const photo = await Gallery.create({
      studioId: studio._id,
      uploaderId: req.user.id,
      originalName: req.file.originalname || "",
      contentType: req.file.mimetype,
      relativePath,
    });

    res.status(201).json(buildPhotoResponse(photo));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};
