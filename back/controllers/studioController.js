const Studio = require("../models/Studio");
const Service = require("../models/Service");
const User = require("../models/User");
const Order = require("../models/Order");

const BLOCKING_STATUSES = new Set([
  "new",
  "waiting_payment",
  "paid",
  "not_started",
  "assigned",
  "in_progress",
  "completed",
]);

const parseTime = (value) => {
  if (!value || !value.includes(":")) {
    const error = new Error("Некорректное время");
    error.statusCode = 400;
    throw error;
  }
  const [hours, minutes] = value.split(":").map((item) => Number(item));
  if (
    Number.isNaN(hours) ||
    Number.isNaN(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    const error = new Error("Некорректное время");
    error.statusCode = 400;
    throw error;
  }
  return hours * 60 + minutes;
};

const formatTime = (value) => {
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
};

const overlaps = (startA, endA, startB, endB) => startA < endB && startB < endA;

const getDirectorStudio = async (directorId) => {
  const studio = await Studio.findOne({ ownerId: directorId });
  if (!studio) {
    const error = new Error("Сначала заполните данные фотостудии");
    error.statusCode = 400;
    throw error;
  }
  return studio;
};

const getServicesMap = async (studioIds) => {
  if (!studioIds.length) return {};
  const services = await Service.find({
    studioId: { $in: studioIds },
    isActive: true,
  }).lean();

  return services.reduce((acc, service) => {
    const key = service.studioId.toString();
    acc[key] = acc[key] || [];
    acc[key].push(service);
    return acc;
  }, {});
};

exports.getStudios = async (req, res) => {
  try {
    const { serviceName } = req.query;
    const filter = {};
    let studioIds = null;

    if (serviceName) {
      const services = await Service.find({ name: serviceName, isActive: true }).select("studioId");
      studioIds = services.map((service) => service.studioId);
      if (!studioIds.length) {
        return res.json([]);
      }
      filter._id = { $in: studioIds };
    }

    const studios = await Studio.find(filter).sort({ createdAt: -1 }).lean();
    if (!studios.length) {
      return res.json([]);
    }

    const servicesMap = await getServicesMap(studios.map((studio) => studio._id));
    const response = studios.map((studio) => ({
      ...studio,
      services: servicesMap[studio._id.toString()] || [],
    }));

    res.json(response);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getMyStudio = async (req, res) => {
  try {
    const studio = await Studio.findOne({ ownerId: req.user.id });
    if (!studio) {
      return res.status(404).json({ message: "Студия не найдена" });
    }
    const services = await Service.find({ studioId: studio._id, isActive: true });
    const data = studio.toObject();
    data.services = services;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getStudioById = async (req, res) => {
  try {
    const studio = await Studio.findById(req.params.id);
    if (!studio) {
      return res.status(404).json({ message: "Студия не найдена" });
    }
    const services = await Service.find({ studioId: studio._id, isActive: true });
    const data = studio.toObject();
    data.services = services;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.createStudio = async (req, res) => {
  try {
    const existing = await Studio.findOne({ ownerId: req.user.id });
    if (existing) {
      return res.status(400).json({ message: "Студия уже создана" });
    }

    const payload = { ...req.body };
    if (payload.slotStepMinutes != null) {
      payload.slotStepMinutes = Number(payload.slotStepMinutes);
    }

    const studio = await Studio.create({
      ...payload,
      ownerId: req.user.id,
    });

    await User.findByIdAndUpdate(req.user.id, { studioId: studio._id });

    res.status(201).json(studio);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.updateStudio = async (req, res) => {
  try {
    const studio = await Studio.findById(req.params.id);
    if (!studio) {
      return res.status(404).json({ message: "Студия не найдена" });
    }

    if (req.user.role === "director" && studio.ownerId.toString() !== req.user.id) {
      return res.status(403).json({ message: "Access denied" });
    }

    const updates = { ...req.body };
    if (updates.slotStepMinutes != null) {
      updates.slotStepMinutes = Number(updates.slotStepMinutes);
    }

    const updated = await Studio.findByIdAndUpdate(req.params.id, updates, { new: true });
    res.json(updated);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getAvailability = async (req, res) => {
  try {
    const { date, serviceName, serviceId, studioId } = req.query;
    if (!date) {
      return res.status(400).json({ message: "Дата обязательна" });
    }
    if (!serviceName && !serviceId) {
      return res.status(400).json({ message: "Укажите услугу" });
    }

    const serviceFilter = { isActive: true };
    if (serviceId) {
      serviceFilter._id = serviceId;
    } else {
      serviceFilter.name = serviceName;
      if (studioId) {
        serviceFilter.studioId = studioId;
      }
    }

    const services = await Service.find(serviceFilter);
    if (!services.length) {
      return res.json([]);
    }

    const studios = await Studio.find({ _id: { $in: services.map((s) => s.studioId) } });
    const studioMap = new Map(studios.map((studio) => [studio._id.toString(), studio]));

    const response = [];
    for (const service of services) {
      const studio = studioMap.get(service.studioId.toString());
      if (!studio) continue;

      let slotStep = Number(studio.slotStepMinutes || 30);
      if (!slotStep || slotStep <= 0) slotStep = 30;

      const duration = Number(service.duration || 0);
      if (!duration || duration <= 0) continue;

      const workStart = parseTime(studio.workdayStart || "09:00");
      const workEnd = parseTime(studio.workdayEnd || "20:00");

      const photographers = await User.find({
        studioId: studio._id,
        role: "photographer",
        isActive: true,
        availabilityStatus: { $ne: "unavailable" },
      });

      let candidateIds = new Set(photographers.map((p) => p._id.toString()));
      const assignedIds = (service.photographerIds || []).map((id) => id.toString());
      if (assignedIds.length) {
        candidateIds = new Set(assignedIds.filter((id) => candidateIds.has(id)));
      }

      if (!candidateIds.size) {
        response.push({ studio, service, slots: [] });
        continue;
      }

      const busyOrders = await Order.find({
        studioId: studio._id,
        date,
        status: { $in: Array.from(BLOCKING_STATUSES) },
        photographerId: { $in: Array.from(candidateIds) },
      });

      const busyMap = {};
      busyOrders.forEach((order) => {
        const key = order.photographerId.toString();
        busyMap[key] = busyMap[key] || [];
        busyMap[key].push(order);
      });

      const slots = [];
      let current = workStart;
      while (current + duration <= workEnd) {
        const slotStart = current;
        const slotEnd = current + duration;
        let availableCount = 0;

        for (const photographerIdValue of candidateIds) {
          const orders = busyMap[photographerIdValue] || [];
          let hasOverlap = false;
          for (const order of orders) {
            const existingStart = parseTime(order.startTime);
            const existingEnd = parseTime(order.endTime);
            if (overlaps(slotStart, slotEnd, existingStart, existingEnd)) {
              hasOverlap = true;
              break;
            }
          }
          if (!hasOverlap) {
            availableCount += 1;
          }
        }

        slots.push({
          startTime: formatTime(slotStart),
          endTime: formatTime(slotEnd),
          availableCount,
          isAvailable: availableCount > 0,
        });

        current += slotStep;
      }

      response.push({ studio, service, slots });
    }

    res.json(response);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getAvailablePhotographers = async (req, res) => {
  try {
    const { serviceId, date, startTime } = req.query;
    if (!serviceId || !date || !startTime) {
      return res.status(400).json({ message: "Недостаточно данных" });
    }
    const studio = await Studio.findById(req.params.id);
    if (!studio) {
      return res.status(404).json({ message: "Студия не найдена" });
    }

    const service = await Service.findOne({
      _id: serviceId,
      studioId: studio._id,
      isActive: true,
    });
    if (!service) {
      return res.status(404).json({ message: "Услуга не найдена" });
    }

    const duration = Number(service.duration || 0);
    if (!duration || duration <= 0) {
      return res.status(400).json({ message: "Некорректная длительность" });
    }

    const slotStart = parseTime(startTime);
    const slotEnd = slotStart + duration;

    const photographers = await User.find({
      studioId: studio._id,
      role: "photographer",
      isActive: true,
      availabilityStatus: { $ne: "unavailable" },
    });

    let candidateIds = new Set(photographers.map((p) => p._id.toString()));
    const assignedIds = (service.photographerIds || []).map((id) => id.toString());
    if (assignedIds.length) {
      candidateIds = new Set(assignedIds.filter((id) => candidateIds.has(id)));
    }

    if (!candidateIds.size) {
      return res.json([]);
    }

    const busyOrders = await Order.find({
      studioId: studio._id,
      date,
      status: { $in: Array.from(BLOCKING_STATUSES) },
      photographerId: { $in: Array.from(candidateIds) },
    });

    const busyMap = {};
    busyOrders.forEach((order) => {
      const key = order.photographerId.toString();
      busyMap[key] = busyMap[key] || [];
      busyMap[key].push(order);
    });

    const available = [];
    for (const photographer of photographers) {
      if (!candidateIds.has(photographer._id.toString())) continue;
      const orders = busyMap[photographer._id.toString()] || [];
      let hasOverlap = false;
      for (const order of orders) {
        const existingStart = parseTime(order.startTime);
        const existingEnd = parseTime(order.endTime);
        if (overlaps(slotStart, slotEnd, existingStart, existingEnd)) {
          hasOverlap = true;
          break;
        }
      }
      if (!hasOverlap) {
        available.push({
          _id: photographer._id,
          name: photographer.name,
          email: photographer.email,
          role: photographer.role,
        });
      }
    }

    res.json(available);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};
