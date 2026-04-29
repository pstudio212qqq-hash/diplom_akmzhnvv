const Service = require("../models/Service");
const Studio = require("../models/Studio");
const User = require("../models/User");

const getUserStudioId = async (user) => {
  if (user.studioId) {
    return user.studioId;
  }
  if (user.role === "director") {
    const studio = await Studio.findOne({ ownerId: user.id });
    if (studio) {
      return studio._id;
    }
  }
  const error = new Error("Студия не настроена");
  error.statusCode = 400;
  throw error;
};

const validatePhotographers = async (studioId, photographerIds) => {
  if (!photographerIds || !photographerIds.length) {
    return [];
  }

  const photographers = await User.find({
    _id: { $in: photographerIds },
    role: "photographer",
    studioId,
  }).select("_id");

  if (photographers.length !== photographerIds.length) {
    const error = new Error("Некорректные фотографы");
    error.statusCode = 400;
    throw error;
  }

  return photographerIds;
};

exports.getServices = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role !== "superadmin") {
      const studioId = await getUserStudioId(req.user);
      filter.studioId = studioId;
    }
    const services = await Service.find(filter).sort({ createdAt: -1 });
    res.json(services);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getPublicServices = async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.query.studioId) {
      filter.studioId = req.query.studioId;
    }
    const services = await Service.find(filter).sort({ createdAt: -1 });
    res.json(services);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getServiceById = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    if (req.user.role !== "superadmin" && service.studioId?.toString() !== req.user.studioId?.toString()) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(service);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createService = async (req, res) => {
  try {
    const studioId = await getUserStudioId(req.user);
    const { name, description, price, duration, photographerIds, isActive } = req.body;

    const validatedPhotographers = await validatePhotographers(studioId, photographerIds || []);

    const service = await Service.create({
      studioId,
      name,
      description: description || "",
      price: price != null ? Number(price) : 0,
      duration: duration != null ? Number(duration) : 0,
      photographerIds: validatedPhotographers,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json(service);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.updateService = async (req, res) => {
  try {
    const studioId = await getUserStudioId(req.user);
    const updates = { ...req.body };

    if (updates.photographerIds) {
      updates.photographerIds = await validatePhotographers(studioId, updates.photographerIds);
    }

    if (updates.price != null) {
      updates.price = Number(updates.price);
    }
    if (updates.duration != null) {
      updates.duration = Number(updates.duration);
    }

    const service = await Service.findOneAndUpdate(
      { _id: req.params.id, studioId },
      updates,
      { new: true }
    );

    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    res.json(service);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.deleteService = async (req, res) => {
  try {
    const studioId = await getUserStudioId(req.user);
    const service = await Service.findOneAndDelete({ _id: req.params.id, studioId });
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }
    res.json({ message: "Service deleted successfully" });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};
