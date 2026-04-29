const express = require("express");
const {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  toggleUserStatus,
  updateAvailability,
} = require("../controllers/userController");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const router = express.Router();

router.get("/", auth, role("superadmin", "director"), getAllUsers);
router.patch("/me/availability", auth, role("photographer"), updateAvailability);
router.get("/:id", auth, getUserById);
router.post("/", auth, role("superadmin", "director"), createUser);
router.put("/:id", auth, role("superadmin", "director"), updateUser);
router.delete("/:id", auth, role("superadmin", "director"), deleteUser);
router.patch("/:id/toggle-status", auth, role("superadmin", "director"), toggleUserStatus);

module.exports = router;
