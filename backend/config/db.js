const mysql = require("mysql2/promise");
require("dotenv").config();

const sslEnabled = String(process.env.DB_SSL || "").toLowerCase() === "true";

const db = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT,
    ssl: sslEnabled
        ? {
            minVersion: "TLSv1.2",
            rejectUnauthorized: String(process.env.DB_SSL_REJECT_UNAUTHORIZED || "true").toLowerCase() !== "false"
        }
        : undefined,
    dateStrings: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 0
});

module.exports = db;    