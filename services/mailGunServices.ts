import Mailgun from "mailgun.js";
import formData from "form-data";
import dotenv from "dotenv";

dotenv.config();

const mailgun = new Mailgun(formData);
const mg = mailgun.client({
    username: "api",
    key: process.env.MAILGUN_API_KEY || "",
});

// Send OTP Email
export const sendOtpEmail = async (email: string, otp: string) => {
    try {
        const messageData = {
            from: `The HubPilot Team <${process.env.MAILGUN_FROM}>`,
            to: email,
            subject: "Your One-Time Password for HubPilot",
            html: `
                <p>Hi there,</p>
                <p>Here's your one-time password (OTP) for HubPilot: <strong>${otp}</strong></p>
                <p>This code will expire in 10 minutes. Please use it promptly to continue.</p>
                <p>Best regards,</p>
                <p>The HubPilot Team</p>
            `,
        };

        await mg.messages.create(process.env.MAILGUN_DOMAIN || "", messageData);
        return true;
    } catch (error) {
        console.error("Error sending OTP email:", error);
        return false;
    }
};
