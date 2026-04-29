const express = require("express");
const {
  getSummary,
  getStatistics,
  exportPDF,
  exportCSV,
  getPhotographerPayments,
} = require("../controllers/reportController");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const router = express.Router();

router.get("/summary", auth, role("superadmin", "director", "manager"), getSummary);
router.get("/statistics", auth, role("superadmin", "director", "manager"), getStatistics);
router.get("/export/pdf", auth, role("superadmin", "director", "manager"), exportPDF);
router.get("/export/csv", auth, role("superadmin", "director", "manager"), exportCSV);
router.get(
  "/photographer-payments",
  auth,
  role("superadmin", "director", "manager"),
  getPhotographerPayments
);

module.exports = router;
