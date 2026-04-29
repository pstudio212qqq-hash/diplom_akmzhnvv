const bcrypt = require("bcryptjs");
const User = require("../models/User");
const VerificationCode = require("../models/VerificationCode");
const {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
} = require("../utils/tokenUtils");
const {
  generateVerificationCode,
  sendPasswordResetEmail,
} = require("../services/emailService");

const ROLE_VALUES = new Set([
  "client",
  "photographer",
  "manager",
  "director",
  "superadmin",
]);

const normalizeRole = (value) => (value || "").toLowerCase().trim();
const serializeStudioId = (studioId) => (studioId ? studioId.toString() : null);

const validatePassword = (password) => {
  if (!password || password.length < 6) {
    return { valid: false, message: "Пароль должен содержать минимум 6 символов" };
  }
  if (!/[A-ZА-ЯЁ]/.test(password)) {
    return { valid: false, message: "Пароль должен начинаться с заглавной буквы" };
  }
  if (!/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
    return { valid: false, message: "Пароль должен содержать специальный символ (!@#$%^&* и т.д.)" };
  }
  return { valid: true };
};

const normalizeFlag = (value) =>
  String(value || "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .toLowerCase() === "true";

const register = async (req, res) => {
  try {
    const { name, email, password, role, phone } = req.body;

    const passwordValidation = validatePassword(password || "");
    if (!passwordValidation.valid) {
      return res.status(400).json({ message: passwordValidation.message });
    }

    const roleValue = normalizeRole(role || "client");
    if (roleValue !== "client") {
      return res.status(403).json({ message: "Регистрация доступна только для клиентов" });
    }
    if (!ROLE_VALUES.has(roleValue)) {
      return res.status(400).json({ message: "Некорректная роль" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email уже используется" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: roleValue,
      phone: phone || "",
      isActive: true,
      availabilityStatus: "available",
      emailVerified: true,
      studioId: null,
    });

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    res.status(201).json({
      message: "Регистрация успешна!",
      accessToken,
      refreshToken,
      role: user.role,
      userId: user._id,
      name: user.name,
      email: user.email,
      studioId: serializeStudioId(user.studioId),
    });
  } catch (error) {
    console.error("Ошибка регистрации:", error);
    res.status(500).json({ message: error.message });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: "Неверный email или пароль" });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: "Аккаунт деактивирован" });
    }

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    res.json({
      accessToken,
      refreshToken,
      role: user.role,
      userId: user._id,
      name: user.name,
      email: user.email,
      studioId: serializeStudioId(user.studioId),
    });
  } catch (error) {
    console.error("Ошибка входа:", error);
    res.status(500).json({ message: error.message });
  }
};

const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: "Email обязателен" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.json({
        message: "Если указанный email зарегистрирован, на него отправлен код для сброса пароля",
      });
    }

    const code = generateVerificationCode();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await VerificationCode.deleteMany({ email, type: "password_reset" });

    await VerificationCode.create({
      email,
      code,
      type: "password_reset",
      expiresAt,
    });

    const smtpDisabled = normalizeFlag(process.env.SMTP_DISABLED);
    const allowResetCode =
      normalizeFlag(process.env.RESET_CODE_IN_RESPONSE) || smtpDisabled;

    if (!smtpDisabled) {
      try {
        await sendPasswordResetEmail(email, code);
      } catch (mailError) {
        console.error("Ошибка отправки письма для сброса пароля:", mailError);
        if (!allowResetCode) {
          return res.status(500).json({
            message: "Не удалось отправить письмо с кодом сброса. Проверьте настройки SMTP.",
          });
        }
      }
    }

    const response = {
      message: "Если указанный email зарегистрирован, на него отправлен код для сброса пароля",
    };
    if (allowResetCode) {
      response.code = code;
    }
    res.json(response);
  } catch (error) {
    console.error("Ошибка запроса сброса пароля:", error);
    res.status(500).json({ message: error.message });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ message: "Email, код и новый пароль обязательны" });
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.valid) {
      return res.status(400).json({ message: passwordValidation.message });
    }

    const verificationCode = await VerificationCode.findOne({
      email,
      code,
      type: "password_reset",
      isUsed: false,
    });

    if (!verificationCode) {
      return res.status(400).json({ message: "Неверный код подтверждения" });
    }

    if (new Date() > verificationCode.expiresAt) {
      await VerificationCode.deleteOne({ _id: verificationCode._id });
      return res.status(400).json({ message: "Код подтверждения истек" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "Пользователь не найден" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();

    await VerificationCode.deleteOne({ _id: verificationCode._id });

    res.json({ message: "Пароль успешно изменен" });
  } catch (error) {
    console.error("Ошибка сброса пароля:", error);
    res.status(500).json({ message: error.message });
  }
};

const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    const decoded = verifyToken(refreshToken, true);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(403).json({ message: "Invalid refresh token" });
    }

    const accessToken = generateAccessToken(user._id, user.role);
    res.json({
      accessToken,
      refreshToken,
      role: user.role,
      userId: user._id,
      name: user.name,
      email: user.email,
      studioId: serializeStudioId(user.studioId),
    });
  } catch (err) {
    res.status(403).json({ message: "Invalid refresh token" });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  refresh,
  getMe,
};
