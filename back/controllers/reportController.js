const Order = require("../models/Order");
const User = require("../models/User");
const Studio = require("../models/Studio");
const { generatePDF } = require("../utils/pdfGenerator");
const { generateCSV } = require("../utils/csvExporter");

const parseDate = (value) => {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const normalizeStatus = (value) => (value ? value.toLowerCase() : null);

const getUserStudioId = async (user) => {
  if (user.studioId) return user.studioId;
  if (user.role === "director") {
    const studio = await Studio.findOne({ ownerId: user.id });
    if (studio) return studio._id;
  }
  return null;
};

const hydrateOrdersWithPeople = async (orders) => {
  if (!orders.length) return [];

  const userIds = new Set();
  orders.forEach((order) => {
    if (order.clientId) userIds.add(order.clientId.toString());
    if (order.photographerId) userIds.add(order.photographerId.toString());
  });

  const users = await User.find({ _id: { $in: Array.from(userIds) } }).select(
    "_id name email phone"
  );
  const userMap = new Map(users.map((user) => [user._id.toString(), user]));

  return orders.map((order) => {
    const data = order.toObject();
    const client = userMap.get(order.clientId?.toString());
    const photographer = userMap.get(order.photographerId?.toString());
    return {
      ...data,
      client: client
        ? { _id: client._id, name: client.name, email: client.email, phone: client.phone }
        : null,
      photographer: photographer
        ? {
            _id: photographer._id,
            name: photographer.name,
            email: photographer.email,
            phone: photographer.phone,
          }
        : null,
    };
  });
};

exports.getSummary = async (req, res) => {
  try {
    const filter = { status: { $ne: "cancelled" } };
    const studioId = await getUserStudioId(req.user);
    if (studioId && req.user.role !== "superadmin") {
      filter.studioId = studioId;
    }

    const totalOrders = await Order.countDocuments(filter);
    const revenueResult = await Order.aggregate([
      { $match: filter },
      { $group: { _id: null, total: { $sum: "$price" } } },
    ]);
    const totalRevenue = revenueResult[0]?.total || 0;

    const ordersByStatus = await Order.aggregate([
      { $match: filter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);
    const ordersByStatusMap = ordersByStatus.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    const userStatsFilter = {};
    if (studioId && req.user.role !== "superadmin") {
      userStatsFilter.studioId = studioId;
    }
    const userStats = await User.aggregate([
      { $match: userStatsFilter },
      { $group: { _id: "$role", count: { $sum: 1 } } },
    ]);
    const userStatsMap = userStats.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    const topPhotographersByOrdersRaw = await Order.aggregate([
      { $match: { ...filter, photographerId: { $ne: null } } },
      { $group: { _id: "$photographerId", orderCount: { $sum: 1 } } },
      { $sort: { orderCount: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "photographer",
        },
      },
      { $unwind: "$photographer" },
      {
        $project: {
          _id: 1,
          name: "$photographer.name",
          email: "$photographer.email",
          orderCount: 1,
        },
      },
    ]);
    const topPhotographersByOrders = topPhotographersByOrdersRaw.map((item) => ({
      ...item,
      _id: item._id?.toString() || item._id,
    }));

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const ordersByMonth = await Order.aggregate([
      { $match: { ...filter, createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } },
          count: { $sum: 1 },
          revenue: { $sum: "$price" },
        },
      },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    const ordersByMonthFormatted = ordersByMonth.map((item) => ({
      month: `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
      count: item.count,
      revenue: item.revenue,
    }));

    const recentOrders = await Order.find(filter).sort({ createdAt: -1 }).limit(10);
    const hydratedRecentOrders = await hydrateOrdersWithPeople(recentOrders);

    const avgOrderPrice = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const completedOrders = await Order.countDocuments({ ...filter, status: "completed" });
    const completionRate = totalOrders > 0 ? (completedOrders / totalOrders) * 100 : 0;

    res.json({
      totalOrders,
      totalRevenue,
      avgOrderPrice: Math.round(avgOrderPrice),
      completionRate: Math.round(completionRate * 10) / 10,
      userStats: userStatsMap,
      ordersByStatus: ordersByStatusMap,
      topPhotographersByOrders,
      ordersByMonth: ordersByMonthFormatted,
      recentOrders: hydratedRecentOrders,
    });
  } catch (err) {
    console.error("Ошибка при получении статистики:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.getStatistics = async (req, res) => {
  try {
    const { startDate, endDate, status, photographerId } = req.query;
    const filter = {};

    const studioId = await getUserStudioId(req.user);
    if (studioId && req.user.role !== "superadmin") {
      filter.studioId = studioId;
    }

    const startDt = parseDate(startDate);
    const endDt = parseDate(endDate);
    if (startDt || endDt) {
      filter.createdAt = {};
      if (startDt) filter.createdAt.$gte = startDt;
      if (endDt) filter.createdAt.$lte = endDt;
    }

    const statusValue = normalizeStatus(status);
    if (statusValue) {
      filter.status = statusValue;
    }

    if (photographerId) {
      filter.photographerId = photographerId;
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    const hydratedOrders = await hydrateOrdersWithPeople(orders);

    const totalRevenue = hydratedOrders.reduce((sum, order) => sum + (order.price || 0), 0);
    const totalOrders = hydratedOrders.length;
    const avgPrice = totalOrders ? totalRevenue / totalOrders : 0;

    res.json({
      totalRevenue,
      totalOrders,
      avgPrice: Math.round(avgPrice),
      orders: hydratedOrders,
    });
  } catch (err) {
    console.error("Ошибка при получении статистики:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.exportPDF = async (req, res) => {
  try {
    const { startDate, endDate, status } = req.query;
    const filter = {};

    const studioId = await getUserStudioId(req.user);
    if (studioId && req.user.role !== "superadmin") {
      filter.studioId = studioId;
    }

    const startDt = parseDate(startDate);
    const endDt = parseDate(endDate);
    if (startDt || endDt) {
      filter.createdAt = {};
      if (startDt) filter.createdAt.$gte = startDt;
      if (endDt) filter.createdAt.$lte = endDt;
    }

    const statusValue = normalizeStatus(status);
    if (statusValue) {
      filter.status = statusValue;
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    const hydratedOrders = await hydrateOrdersWithPeople(orders);

    const pdfBuffer = await generatePDF(hydratedOrders);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=\"orders-report-${Date.now()}.pdf\"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    console.error("Ошибка при экспорте PDF:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.exportCSV = async (req, res) => {
  try {
    const { startDate, endDate, status } = req.query;
    const filter = {};

    const studioId = await getUserStudioId(req.user);
    if (studioId && req.user.role !== "superadmin") {
      filter.studioId = studioId;
    }

    const startDt = parseDate(startDate);
    const endDt = parseDate(endDate);
    if (startDt || endDt) {
      filter.createdAt = {};
      if (startDt) filter.createdAt.$gte = startDt;
      if (endDt) filter.createdAt.$lte = endDt;
    }

    const statusValue = normalizeStatus(status);
    if (statusValue) {
      filter.status = statusValue;
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 });
    const hydratedOrders = await hydrateOrdersWithPeople(orders);

    const csv = await generateCSV(hydratedOrders);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=\"orders-report-${Date.now()}.csv\"`
    );
    res.send(csv);
  } catch (err) {
    console.error("Ошибка при экспорте CSV:", err);
    res.status(500).json({ error: err.message });
  }
};

exports.getPhotographerPayments = async (req, res) => {
  try {
    const { startDate, endDate, percentage = 70 } = req.query;
    const filter = {
      status: "completed",
      photographerId: { $ne: null },
    };

    const studioId = await getUserStudioId(req.user);
    if (studioId && req.user.role !== "superadmin") {
      filter.studioId = studioId;
    }

    const startDt = parseDate(startDate);
    const endDt = parseDate(endDate);
    if (startDt || endDt) {
      filter.createdAt = {};
      if (startDt) filter.createdAt.$gte = startDt;
      if (endDt) filter.createdAt.$lte = endDt;
    }

    const payments = await Order.aggregate([
      { $match: filter },
      {
        $group: {
          _id: "$photographerId",
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: "$price" },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "photographer",
        },
      },
      { $unwind: "$photographer" },
      { $sort: { totalRevenue: -1 } },
    ]);

    const paymentsData = payments.map((item) => {
      const revenue = item.totalRevenue || 0;
      const paymentAmount = Math.round(revenue * (Number(percentage) / 100) * 100) / 100;
      return {
        photographerId: item._id?.toString() || item._id,
        name: item.photographer.name,
        email: item.photographer.email,
        phone: item.photographer.phone,
        totalOrders: item.totalOrders,
        totalRevenue: revenue,
        payment: paymentAmount,
      };
    });

    const summary = {
      totalPhotographers: paymentsData.length,
      totalRevenue: paymentsData.reduce((sum, item) => sum + item.totalRevenue, 0),
      totalPayments: paymentsData.reduce((sum, item) => sum + item.payment, 0),
      percentage: Number(percentage),
    };

    res.json({ summary, payments: paymentsData });
  } catch (err) {
    console.error("Ошибка при расчете выплат:", err);
    res.status(500).json({ error: err.message });
  }
};
