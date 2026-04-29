const Order = require("../models/Order");
const Service = require("../models/Service");
const Studio = require("../models/Studio");
const User = require("../models/User");

const BLOCKING_STATUSES = new Set([
  "new",
  "waiting_payment",
  "paid",
  "not_started",
  "assigned",
  "in_progress",
  "completed",
]);
const PHOTOGRAPHER_VISIBLE_STATUSES = new Set([
  "paid",
  "not_started",
  "assigned",
  "in_progress",
  "completed",
]);

const normalizeStatus = (value) => (value || "").toLowerCase().trim();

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

const getUserStudioId = async (user) => {
  if (user.studioId) return user.studioId;
  if (user.role === "director") {
    const studio = await Studio.findOne({ ownerId: user.id });
    if (studio) return studio._id;
  }
  const error = new Error("Студия не настроена");
  error.statusCode = 400;
  throw error;
};

const hydrateOrders = async (orders) => {
  if (!orders.length) return [];

  const userIds = new Set();
  const serviceIds = new Set();
  const studioIds = new Set();

  orders.forEach((order) => {
    if (order.clientId) userIds.add(order.clientId.toString());
    if (order.photographerId) userIds.add(order.photographerId.toString());
    if (order.serviceId) serviceIds.add(order.serviceId.toString());
    if (order.studioId) studioIds.add(order.studioId.toString());
  });

  const users = await User.find({ _id: { $in: Array.from(userIds) } }).select(
    "_id name email phone role"
  );
  const services = await Service.find({ _id: { $in: Array.from(serviceIds) } }).select(
    "_id name price duration description"
  );
  const studios = await Studio.find({ _id: { $in: Array.from(studioIds) } }).select(
    "_id name city address"
  );

  const userMap = new Map(users.map((user) => [user._id.toString(), user]));
  const serviceMap = new Map(services.map((service) => [service._id.toString(), service]));
  const studioMap = new Map(studios.map((studio) => [studio._id.toString(), studio]));

  return orders.map((order) => {
    const data = order.toObject();
    const client = userMap.get(order.clientId?.toString());
    const photographer = userMap.get(order.photographerId?.toString());
    const service = serviceMap.get(order.serviceId?.toString());
    const studio = studioMap.get(order.studioId?.toString());

    return {
      ...data,
      client: client
        ? {
            _id: client._id,
            name: client.name,
            email: client.email,
            phone: client.phone,
            role: client.role,
          }
        : null,
      photographer: photographer
        ? {
            _id: photographer._id,
            name: photographer.name,
            email: photographer.email,
            phone: photographer.phone,
            role: photographer.role,
          }
        : null,
      service: service
        ? {
            _id: service._id,
            name: service.name,
            price: service.price,
            duration: service.duration,
            description: service.description,
          }
        : null,
      studio: studio
        ? {
            _id: studio._id,
            name: studio.name,
            city: studio.city,
            address: studio.address,
          }
        : null,
    };
  });
};

const ensurePhotographerAvailable = async ({
  photographerId,
  date,
  startTime,
  endTime,
  excludeOrderId,
}) => {
  const filter = {
    photographerId,
    date,
    status: { $in: Array.from(BLOCKING_STATUSES) },
  };
  if (excludeOrderId) {
    filter._id = { $ne: excludeOrderId };
  }

  const orders = await Order.find(filter).select("startTime endTime");
  const newStart = parseTime(startTime);
  const newEnd = parseTime(endTime);

  for (const order of orders) {
    const existingStart = parseTime(order.startTime);
    const existingEnd = parseTime(order.endTime);
    if (overlaps(newStart, newEnd, existingStart, existingEnd)) {
      const error = new Error("Выбранное время занято");
      error.statusCode = 409;
      throw error;
    }
  }
};

exports.createOrder = async (req, res) => {
  try {
    const { studioId, serviceId, photographerId, date, startTime, endTime, comment } = req.body;

    const studio = await Studio.findById(studioId);
    if (!studio) {
      return res.status(404).json({ message: "Студия не найдена" });
    }

    const service = await Service.findOne({ _id: serviceId, studioId: studio._id, isActive: true });
    if (!service) {
      return res.status(404).json({ message: "Услуга не найдена" });
    }

    const photographer = await User.findOne({
      _id: photographerId,
      role: "photographer",
      studioId: studio._id,
      isActive: true,
    });
    if (!photographer) {
      return res.status(404).json({ message: "Фотограф не найден" });
    }

    if (photographer.availabilityStatus === "unavailable") {
      return res.status(409).json({ message: "Фотограф недоступен" });
    }

    const assignedPhotographers = service.photographerIds || [];
    if (assignedPhotographers.length && !assignedPhotographers.some((id) => id.toString() === photographer._id.toString())) {
      return res.status(409).json({ message: "Фотограф не назначен на услугу" });
    }

    const duration = Number(service.duration || 0);
    if (duration <= 0) {
      return res.status(400).json({ message: "Некорректная длительность услуги" });
    }

    const startMinutes = parseTime(startTime);
    const calculatedEnd = formatTime(startMinutes + duration);
    const finalEndTime = endTime || calculatedEnd;
    if (endTime && parseTime(endTime) < startMinutes + duration) {
      return res.status(400).json({ message: "Длительность меньше услуги" });
    }

    const workdayStart = parseTime(studio.workdayStart || "09:00");
    const workdayEnd = parseTime(studio.workdayEnd || "20:00");
    if (startMinutes < workdayStart || parseTime(finalEndTime) > workdayEnd) {
      return res.status(409).json({ message: "Время вне рабочего графика" });
    }

    await ensurePhotographerAvailable({
      photographerId: photographer._id,
      date,
      startTime,
      endTime: finalEndTime,
    });

    const order = await Order.create({
      studioId: studio._id,
      serviceId: service._id,
      serviceName: service.name,
      clientId: req.user.id,
      photographerId: photographer._id,
      date,
      startTime,
      endTime: finalEndTime,
      price: service.price || 0,
      status: "new",
      paymentStatus: "waiting_payment",
      comment: comment || "",
      result: "",
    });

    const hydrated = await hydrateOrders([order]);
    res.status(201).json(hydrated[0] || order);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getOrders = async (req, res) => {
  try {
    const filter = {};
    if (req.user.role === "photographer") {
      filter.photographerId = req.user.id;
    } else if (req.user.role === "client") {
      filter.clientId = req.user.id;
    } else if (["director", "manager"].includes(req.user.role)) {
      filter.studioId = await getUserStudioId(req.user);
    }

    if (req.user.role === "photographer") {
      if (req.query.status) {
        const normalized = normalizeStatus(req.query.status);
        if (!PHOTOGRAPHER_VISIBLE_STATUSES.has(normalized)) {
          return res.json([]);
        }
        filter.status = normalized;
      } else {
        filter.$or = [
          { paymentStatus: "paid" },
          { status: { $in: Array.from(PHOTOGRAPHER_VISIBLE_STATUSES) } },
        ];
      }
    } else if (req.query.status) {
      filter.status = normalizeStatus(req.query.status);
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    const hydrated = await hydrateOrders(orders);
    res.json(hydrated);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (req.user.role === "client" && order.clientId.toString() !== req.user.id) {
      return res.status(403).json({ message: "Access denied" });
    }
    if (req.user.role === "photographer") {
      if (order.photographerId.toString() !== req.user.id) {
        return res.status(403).json({ message: "Access denied" });
      }
      const statusValue = normalizeStatus(order.status);
      const paymentValue = normalizeStatus(order.paymentStatus);
      if (paymentValue !== "paid" && !PHOTOGRAPHER_VISIBLE_STATUSES.has(statusValue)) {
        return res.status(403).json({ message: "Access denied" });
      }
    }
    if (["director", "manager"].includes(req.user.role)) {
      const studioId = await getUserStudioId(req.user);
      if (order.studioId.toString() !== studioId.toString()) {
        return res.status(403).json({ message: "Access denied" });
      }
    }

    const hydrated = await hydrateOrders([order]);
    res.json(hydrated[0] || order);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.updateOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: "Order not found" });

    if (req.user.role === "client") {
      if (order.clientId.toString() !== req.user.id) {
        return res.status(403).json({ message: "Access denied" });
      }

      const updates = { ...req.body };
      if (!updates.status) {
        return res.status(400).json({ message: "Статус обязателен" });
      }

      const extraFields = Object.keys(updates).filter((key) => key !== "status");
      if (extraFields.length) {
        return res.status(403).json({ message: "Клиент может только отменить заказ" });
      }

      const currentStatus = normalizeStatus(order.status);
      if (["in_progress", "completed", "cancelled"].includes(currentStatus)) {
        return res.status(403).json({ message: "Невозможно отменить заказ в текущем статусе" });
      }

      const nextStatus = normalizeStatus(updates.status);
      if (nextStatus !== "cancelled") {
        return res.status(403).json({ message: "Клиент может только отменить заказ" });
      }

      const updatedOrder = await Order.findByIdAndUpdate(
        order._id,
        { status: "cancelled", paymentStatus: "cancelled" },
        { new: true }
      );
      const hydrated = await hydrateOrders([updatedOrder]);
      return res.json(hydrated[0] || updatedOrder);
    }

    if (req.user.role === "director") {
      return res.status(403).json({ message: "Директор может только просматривать заказы" });
    }
    if (req.user.role === "manager" && normalizeStatus(order.status) === "in_progress") {
      return res.status(403).json({ message: "Заказ в работе. Изменения доступны фотографу" });
    }
    if (req.user.role === "photographer") {
      if (order.photographerId.toString() !== req.user.id) {
        return res.status(403).json({ message: "Access denied" });
      }
      const statusValue = normalizeStatus(order.status);
      const paymentValue = normalizeStatus(order.paymentStatus);
      if (paymentValue !== "paid" && !PHOTOGRAPHER_VISIBLE_STATUSES.has(statusValue)) {
        return res.status(403).json({ message: "Access denied" });
      }
    }

    if (["director", "manager"].includes(req.user.role)) {
      const studioId = await getUserStudioId(req.user);
      if (order.studioId.toString() !== studioId.toString()) {
        return res.status(403).json({ message: "Access denied" });
      }
    }

    const updates = { ...req.body };

    if (req.user.role === "manager" && updates.status) {
      return res.status(403).json({ message: "Менеджер не может менять статус заказа" });
    }

    if (req.user.role === "photographer") {
      const allowed = new Set(["status", "result", "comment"]);
      const extraFields = Object.keys(updates).filter((key) => !allowed.has(key));
      if (extraFields.length) {
        return res.status(403).json({ message: "Недостаточно прав" });
      }
    }

    if (updates.status) {
      updates.status = normalizeStatus(updates.status);
    }
    if (updates.paymentStatus) {
      updates.paymentStatus = normalizeStatus(updates.paymentStatus);
      if (updates.paymentStatus === "paid") {
        const currentStatus = normalizeStatus(updates.status || order.status);
        if (["", "waiting_payment", "paid"].includes(currentStatus)) {
          updates.status = updates.status || "not_started";
        }
      } else if (updates.paymentStatus === "cancelled") {
        updates.status = updates.status || "cancelled";
      }
    }

    if (updates.date instanceof Date) {
      updates.date = updates.date.toISOString().split("T")[0];
    }

    const needsRecalc = ["serviceId", "photographerId", "date", "startTime", "endTime"].some(
      (key) => updates[key] !== undefined
    );

    if (needsRecalc) {
      const serviceId = updates.serviceId || order.serviceId;
      const service = await Service.findById(serviceId);
      if (!service) {
        return res.status(404).json({ message: "Услуга не найдена" });
      }

      if (service.studioId.toString() !== order.studioId.toString()) {
        return res.status(400).json({ message: "Услуга не принадлежит студии" });
      }

      const studio = await Studio.findById(order.studioId);
      if (!studio) {
        return res.status(404).json({ message: "Студия не найдена" });
      }

      const photographerId = updates.photographerId || order.photographerId;
      const photographer = await User.findOne({
        _id: photographerId,
        role: "photographer",
        studioId: order.studioId,
        isActive: true,
      });
      if (!photographer) {
        return res.status(404).json({ message: "Фотограф не найден" });
      }

      const assignedPhotographers = service.photographerIds || [];
      if (assignedPhotographers.length && !assignedPhotographers.some((id) => id.toString() === photographer._id.toString())) {
        return res.status(409).json({ message: "Фотограф не назначен на услугу" });
      }

      const dateValue = updates.date || order.date;
      const startValue = updates.startTime || order.startTime;
      const duration = Number(service.duration || 0);
      let endValue = updates.endTime;
      if (!endValue) {
        endValue = formatTime(parseTime(startValue) + duration);
        updates.endTime = endValue;
      } else if (parseTime(endValue) < parseTime(startValue) + duration) {
        return res.status(400).json({ message: "Длительность меньше услуги" });
      }

      const workdayStart = parseTime(studio.workdayStart || "09:00");
      const workdayEnd = parseTime(studio.workdayEnd || "20:00");
      if (parseTime(startValue) < workdayStart || parseTime(endValue) > workdayEnd) {
        return res.status(409).json({ message: "Время вне рабочего графика" });
      }

      await ensurePhotographerAvailable({
        photographerId: photographer._id,
        date: dateValue,
        startTime: startValue,
        endTime: endValue,
        excludeOrderId: order._id,
      });

      updates.serviceId = service._id;
      updates.photographerId = photographer._id;
      updates.serviceName = service.name;
      updates.price = service.price || 0;
    }

    const updatedOrder = await Order.findByIdAndUpdate(order._id, updates, { new: true });
    const hydrated = await hydrateOrders([updatedOrder]);
    res.json(hydrated[0] || updatedOrder);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};

exports.deleteOrder = async (req, res) => {
  try {
    if (req.user.role === "director") {
      const studioId = await getUserStudioId(req.user);
      const order = await Order.findById(req.params.id);
      if (!order || order.studioId.toString() !== studioId.toString()) {
        return res.status(404).json({ message: "Order not found" });
      }
    }

    const deleted = await Order.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ message: "Order not found" });
    }
    res.json({ message: "Order deleted" });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
};
