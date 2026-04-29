const { verifyToken } = require("../utils/tokenUtils");
const User = require("../models/User");

module.exports = async (req, res, next) => {
  const token = req.header("Authorization")?.replace("Bearer ", "");
  if (!token) return res.status(401).json({ message: "No token" });

  try {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: "Аккаунт деактивирован" });
    }
    req.user = {
      id: user._id.toString(),
      role: user.role,
      studioId: user.studioId,
      email: user.email,
      name: user.name,
    };
    next();
  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};
