const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Studio = require("../models/Studio");

const STAFF_ROLES = new Set(["manager", "photographer"]);

const normalizeRole = (value) => (value || "").toLowerCase().trim();

const getDirectorStudio = async (directorId) => {
  const studio = await Studio.findOne({ ownerId: directorId });
  if (!studio) {
    const error = new Error("Сначала заполните данные фотостудии");
    error.statusCode = 400;
    throw error;
  }
  return studio;
};

const getAllUsers = async (req, res) => {
  try {
    const { role } = req.query;
    const roleValue = normalizeRole(role);

    let filter = {};
    if (req.user.role === "superadmin") {
      if (roleValue) {
        filter.role = roleValue;
      }
    } else {
      const studio = await getDirectorStudio(req.user.id);
      filter.studioId = studio._id;
      if (roleValue) {
        filter.role = roleValue;
      }
    }

    const users = await User.find(filter).select("-password");
    res.json(users);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });

    if (req.user.role === "superadmin") {
      return res.json(user);
    }

    if (["director", "manager", "photographer"].includes(req.user.role)) {
      if (!user.studioId || user.studioId.toString() !== req.user.studioId?.toString()) {
        return res.status(403).json({ message: "Access denied" });
      }
      return res.json(user);
    }

    if (req.user.role === "client" && user._id.toString() !== req.user.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const createUser = async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;
    const roleValue = normalizeRole(role);

    if (!roleValue) {
      return res.status(400).json({ message: "Некорректная роль" });
    }

    if (req.user.role === "superadmin") {
      if (roleValue !== "director") {
        return res.status(403).json({ message: "Суперадмин может создавать только директоров" });
      }
    } else if (req.user.role === "director") {
      if (!STAFF_ROLES.has(roleValue)) {
        return res.status(403).json({ message: "Директор может создавать только менеджеров и фотографов" });
      }
    } else {
      return res.status(403).json({ message: "Access denied" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: "Email уже используется" });
    }

    let studioId = null;
    if (req.user.role === "director") {
      const studio = await getDirectorStudio(req.user.id);
      studioId = studio._id;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: roleValue,
      phone: phone || "",
      studioId,
      createdBy: req.user.id,
      isActive: true,
      availabilityStatus: "available",
      emailVerified: true,
    });

    const sanitized = await User.findById(user._id).select("-password");
    res.status(201).json(sanitized);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateUser = async (req, res) => {
  try {
    const updates = { ...req.body };

    if (req.user.role === "director") {
      const studio = await getDirectorStudio(req.user.id);
      const target = await User.findById(req.params.id);
      if (!target) return res.status(404).json({ message: "User not found" });

      if (!target.studioId || target.studioId.toString() !== studio._id.toString()) {
        return res.status(403).json({ message: "Access denied" });
      }

      if (!STAFF_ROLES.has(target.role)) {
        return res.status(403).json({ message: "Access denied" });
      }

      if (updates.role && updates.role !== target.role) {
        return res.status(403).json({ message: "Нельзя менять роль сотрудника" });
      }

      delete updates.studioId;
    }

    if (updates.email) {
      const existing = await User.findOne({
        email: updates.email,
        _id: { $ne: req.params.id },
      });
      if (existing) {
        return res.status(400).json({ message: "Email уже используется" });
      }
    }

    if (updates.password) {
      updates.password = await bcrypt.hash(updates.password, 10);
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
    }).select("-password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const deleteUser = async (req, res) => {
  try {
    if (req.user.role === "director") {
      const studio = await getDirectorStudio(req.user.id);
      const target = await User.findById(req.params.id);
      if (!target) return res.status(404).json({ message: "User not found" });

      if (!target.studioId || target.studioId.toString() !== studio._id.toString()) {
        return res.status(403).json({ message: "Access denied" });
      }
      if (!STAFF_ROLES.has(target.role)) {
        return res.status(403).json({ message: "Access denied" });
      }
    }

    const deleted = await User.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({ message: "User deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (req.user.role === "director") {
      const studio = await getDirectorStudio(req.user.id);
      if (!user.studioId || user.studioId.toString() !== studio._id.toString()) {
        return res.status(403).json({ message: "Access denied" });
      }
      if (!STAFF_ROLES.has(user.role)) {
        return res.status(403).json({ message: "Access denied" });
      }
    }

    const newStatus = !user.isActive;
    user.isActive = newStatus;
    await user.save();

    if (user.role === "director") {
      await User.updateMany(
        { createdBy: user._id, role: { $in: Array.from(STAFF_ROLES) } },
        { $set: { isActive: newStatus, updatedAt: new Date() } }
      );
    }

    res.json({
      message: user.isActive ? "User activated" : "User deactivated",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

const updateAvailability = async (req, res) => {
  try {
    const statusValue = (req.body.status || "").toLowerCase().trim();
    if (!["available", "unavailable"].includes(statusValue)) {
      return res.status(400).json({ message: "Некорректный статус" });
    }

    await User.findByIdAndUpdate(req.user.id, { availabilityStatus: statusValue });
    res.json({ message: "Статус обновлен", availabilityStatus: statusValue });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  toggleUserStatus,
  updateAvailability,
};
