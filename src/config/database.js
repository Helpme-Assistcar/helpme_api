require("dotenv").config();

const isProduction = process.env.NODE_ENV === "production";

const ssl = { require: true, rejectUnauthorized: false };

if (isProduction) {
  module.exports = {
    dialect: "postgres",
    use_env_variable: "DATABASE_URL",
    dialectOptions: { ssl },
    logging: false,
  };
} else {
  const useSsl = process.env.DEV_DATABASE_SSL === "true";

  module.exports = {
    dialect: "postgres",
    use_env_variable: "DEV_DATABASE_URL",
    dialectOptions: useSsl ? { ssl } : {},
    logging: false,
  };
}
