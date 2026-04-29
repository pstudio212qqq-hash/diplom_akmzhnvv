const nodemailer = require("nodemailer");

const cleanEnv = (value) => {
  if (value === undefined || value === null) return "";
  return String(value).trim().replace(/^['"]|['"]$/g, "");
};

const cleanPassword = (value) => cleanEnv(value).replace(/\s+/g, "");

const parsePort = (value, fallback) => {
  const cleaned = cleanEnv(value);
  const parsed = parseInt(cleaned || String(fallback), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseBool = (value) => cleanEnv(value).toLowerCase() === "true";

// Создание транспорта для отправки писем
const createTransporter = () => {
  const port = parsePort(process.env.SMTP_PORT, 587);
  let secure = process.env.SMTP_SECURE ? parseBool(process.env.SMTP_SECURE) : port === 465;
  if (port === 465 && !secure) {
    secure = true;
  }
  return nodemailer.createTransport({
    host: cleanEnv(process.env.SMTP_HOST),
    port,
    secure, // true для 465, false для других портов
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 15000,
    auth: {
      user: cleanEnv(process.env.SMTP_USER),
      pass: cleanPassword(process.env.SMTP_PASSWORD),
    },
  });
};

// Генерация 6-значного кода
const generateVerificationCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Отправка кода подтверждения email
const sendVerificationEmail = async (email, code) => {
  const transporter = createTransporter();

  const mailOptions = {
    from: `"${process.env.SMTP_FROM_NAME || 'StudioFlow'}" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Подтверждение регистрации",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Подтверждение регистрации</h2>
        <p>Здравствуйте!</p>
        <p>Ваш код подтверждения:</p>
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0;">
          ${code}
        </div>
        <p>Код действителен в течение 5 минут.</p>
        <p style="color: #666; font-size: 14px;">Если вы не регистрировались на нашем сайте, проигнорируйте это письмо.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};

// Отправка кода для сброса пароля
const sendPasswordResetEmail = async (email, code) => {
  const transporter = createTransporter();

  const mailOptions = {
    from: `"${process.env.SMTP_FROM_NAME || 'StudioFlow'}" <${process.env.SMTP_USER}>`,
    to: email,
    subject: "Сброс пароля",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #333;">Сброс пароля</h2>
        <p>Здравствуйте!</p>
        <p>Вы запросили сброс пароля. Ваш код подтверждения:</p>
        <div style="background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; margin: 20px 0;">
          ${code}
        </div>
        <p>Код действителен в течение 5 минут.</p>
        <p style="color: #666; font-size: 14px;">Если вы не запрашивали сброс пароля, проигнорируйте это письмо.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = {
  generateVerificationCode,
  sendVerificationEmail,
  sendPasswordResetEmail,
};
