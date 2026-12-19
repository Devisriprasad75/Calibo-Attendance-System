
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });
const db = require("../config/db");
const bcrypt = require("bcryptjs");

const users = [
    { email: "admin@calibo.com", password: "Admin@123" },
    { email: "trainer1@calibo.com", password: "Trainer@123" },
    { email: "trainer2@calibo.com", password: "Trainer@456" },
    { email: "learner1@calibo.com", password: "Learner@123" },
    { email: "learner2@calibo.com", password: "Learner@456" },
    { email: "learner3@calibo.com", password: "Learner@789" }
];

async function setupPasswords() {
    try {
        for (const user of users) {
            const hashedPassword = await bcrypt.hash(
                user.password,
                10
            );

            const [result] = await db.execute(
                "UPDATE users SET password_hash = ? WHERE email = ?",
                [hashedPassword, user.email]
            );

            if (result.affectedRows !== 1) {
                throw new Error(
                    `User not found or not updated: ${user.email}`
                );
            }

            console.log(`Password updated: ${user.email}`);
        }

        console.log("All passwords secured successfully!");

    } catch (error) {
        console.error("Password setup failed:", error.message);
    } finally {
        await db.end();
    }
}

setupPasswords();
