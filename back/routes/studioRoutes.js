const express = require("express");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const studioController = require("../controllers/studioController");

const router = express.Router();

router.get("/", studioController.getStudios);
router.get("/availability", studioController.getAvailability);
router.get("/mine", auth, role("director"), studioController.getMyStudio);
router.get("/:id/available-photographers", studioController.getAvailablePhotographers);
router.get("/:id", studioController.getStudioById);

router.post("/", auth, role("director"), studioController.createStudio);
router.put("/:id", auth, role("director", "superadmin"), studioController.updateStudio);

module.exports = router;
