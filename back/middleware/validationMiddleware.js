const { body, param, query, validationResult } = require("express-validator");

// Middleware для проверки результатов валидации
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Ошибка валидации данных",
      errors: errors.array().map((err) => ({
        field: err.path,
        message: err.msg,
      })),
    });
  }
  next();
};

const EMAIL_NORMALIZE_OPTIONS = {
  all_lowercase: true,
  gmail_remove_dots: false,
  gmail_remove_subaddress: false,
  outlookdotcom_remove_subaddress: false,
  yahoo_remove_subaddress: false,
  icloud_remove_subaddress: false,
};

const normalizePhone = (value) => {
  if (!value) return value;
  return value.toString().replace(/[^\d+]/g, "");
};

// Валидация регистрации
const validateRegister = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Имя обязательно")
    .isLength({ min: 2, max: 50 })
    .withMessage("Имя должно быть от 2 до 50 символов"),
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email обязателен")
    .isEmail()
    .withMessage("Некорректный формат email")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("password")
    .notEmpty()
    .withMessage("Пароль обязателен")
    .isLength({ min: 6 })
    .withMessage("Пароль должен содержать минимум 6 символов"),
  body("role")
    .optional()
    .isIn(["client"])
    .withMessage("Некорректная роль"),
  body("phone")
    .optional()
    .customSanitizer(normalizePhone)
    .matches(/^\+?[0-9]{10,15}$/)
    .withMessage("Некорректный формат телефона"),
  validate,
];

// Валидация входа
const validateLogin = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email обязателен")
    .isEmail()
    .withMessage("Некорректный формат email")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("password").notEmpty().withMessage("Пароль обязателен"),
  validate,
];

// Валидация обновления токена
const validateRefreshToken = [
  body("refreshToken").notEmpty().withMessage("Refresh token обязателен"),
  validate,
];

// Валидация создания заказа
const validateCreateOrder = [
  body("studioId").notEmpty().isMongoId().withMessage("Некорректная студия"),
  body("serviceId").notEmpty().isMongoId().withMessage("Некорректная услуга"),
  body("photographerId").notEmpty().isMongoId().withMessage("Некорректный фотограф"),
  body("date")
    .notEmpty()
    .withMessage("Дата обязательна")
    .isISO8601()
    .withMessage("Некорректный формат даты"),
  body("startTime")
    .notEmpty()
    .withMessage("Время начала обязательно")
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Некорректный формат времени (HH:MM)"),
  body("comment")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Комментарий слишком длинный"),
  validate,
];

// Валидация обновления заказа
const validateUpdateOrder = [
  param("id").isMongoId().withMessage("Некорректный ID заказа"),
  body("serviceId").optional().isMongoId().withMessage("Некорректный ID услуги"),
  body("photographerId").optional().isMongoId().withMessage("Некорректный ID фотографа"),
  body("date").optional().isISO8601().withMessage("Некорректный формат даты"),
  body("startTime")
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Некорректный формат времени (HH:MM)"),
  body("endTime")
    .optional()
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Некорректный формат времени (HH:MM)"),
  body("status")
    .optional()
    .isIn([
      "new",
      "waiting_payment",
      "paid",
      "not_started",
      "assigned",
      "in_progress",
      "completed",
      "cancelled",
      "archived",
    ])
    .withMessage("Некорректный статус"),
  body("paymentStatus")
    .optional()
    .isIn(["waiting_payment", "paid", "cancelled"])
    .withMessage("Некорректный статус оплаты"),
  body("comment")
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage("Комментарий слишком длинный"),
  body("result")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Комментарий слишком длинный"),
  validate,
];

// Валидация ID в параметрах
const validateMongoId = [
  param("id").isMongoId().withMessage("Некорректный ID"),
  validate,
];

// Валидация создания пользователя (админ)
const validateCreateUser = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Имя обязательно")
    .isLength({ min: 2, max: 50 })
    .withMessage("Имя должно быть от 2 до 50 символов"),
  body("email")
    .trim()
    .notEmpty()
    .withMessage("Email обязателен")
    .isEmail()
    .withMessage("Некорректный формат email")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("password")
    .notEmpty()
    .withMessage("Пароль обязателен")
    .isLength({ min: 6 })
    .withMessage("Пароль должен содержать минимум 6 символов"),
  body("role")
    .notEmpty()
    .withMessage("Роль обязательна")
    .isIn(["director", "manager", "photographer"])
    .withMessage("Некорректная роль"),
  body("phone")
    .optional()
    .customSanitizer(normalizePhone)
    .matches(/^\+?[0-9]{10,15}$/)
    .withMessage("Некорректный формат телефона"),
  validate,
];

// Валидация обновления пользователя
const validateUpdateUser = [
  param("id").isMongoId().withMessage("Некорректный ID пользователя"),
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Имя должно быть от 2 до 50 символов"),
  body("email")
    .optional()
    .trim()
    .isEmail()
    .withMessage("Некорректный формат email")
    .normalizeEmail(EMAIL_NORMALIZE_OPTIONS),
  body("role")
    .optional()
    .isIn(["client", "photographer", "manager", "director", "superadmin"])
    .withMessage("Некорректная роль"),
  body("phone")
    .optional()
    .customSanitizer(normalizePhone)
    .matches(/^\+?[0-9]{10,15}$/)
    .withMessage("Некорректный формат телефона"),
  validate,
];


// Валидация создания расписания
const validateCreateSchedule = [
  body("date")
    .notEmpty()
    .withMessage("Дата обязательна")
    .isISO8601()
    .withMessage("Некорректный формат даты"),
  body("startTime")
    .notEmpty()
    .withMessage("Время начала обязательно")
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Некорректный формат времени (HH:MM)"),
  body("endTime")
    .notEmpty()
    .withMessage("Время окончания обязательно")
    .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Некорректный формат времени (HH:MM)"),
  body("available")
    .optional()
    .isBoolean()
    .withMessage("Доступность должна быть boolean"),
  validate,
];

module.exports = {
  validate,
  validateRegister,
  validateLogin,
  validateRefreshToken,
  validateCreateOrder,
  validateUpdateOrder,
  validateMongoId,
  validateCreateUser,
  validateUpdateUser,
  validateCreateSchedule,
};
