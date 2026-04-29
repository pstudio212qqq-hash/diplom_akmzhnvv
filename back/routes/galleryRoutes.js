const express = require("express");
const multer = require("multer");
const auth = require("../middleware/authMiddleware");
const role = require("../middleware/roleMiddleware");
const galleryController = require("../controllers/galleryController");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.get("/", galleryController.getGallery);
router.get("/mine", auth, role("director"), galleryController.getMyGallery);
router.post("/", auth, role("director"), upload.single("file"), galleryController.uploadPhoto);

module.exports = router;
