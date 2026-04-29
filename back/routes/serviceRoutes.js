const express = require("express");
const router = express.Router();
const serviceController = require("../controllers/serviceController");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");

// Получить все услуги (для сотрудников)
router.get("/", auth, role("superadmin", "director", "manager", "photographer"), serviceController.getServices);

// Публичный список услуг
router.get("/public", serviceController.getPublicServices);

// Получить одну услугу
router.get("/:id", auth, serviceController.getServiceById);

// Создать услугу (только для директора)
router.post("/", auth, role("director"), serviceController.createService);

// Обновить услугу (только для директора)
router.put("/:id", auth, role("director"), serviceController.updateService);

// Удалить услугу (только для админа)
router.delete(
  "/:id",
  auth,
  role("director"),
  serviceController.deleteService
);

module.exports = router;
