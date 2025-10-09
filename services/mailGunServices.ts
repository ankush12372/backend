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

// Send Password Reset Email
export const sendPasswordResetEmail = async (email: string, otp: string) => {
    try {
        const messageData = {
            from: `The HubPilot Team <${process.env.MAILGUN_FROM}>`,
            to: email,
            subject: "Password Reset Request - HubPilot",
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                    <h2 style="color: #333;">Password Reset Request</h2>
                    <p>Hi there,</p>
                    <p>We received a request to reset your password for your HubPilot account.</p>
                    <p>Your password reset code is:</p>
                    <div style="background-color: #f4f4f4; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; letter-spacing: 2px; margin: 20px 0;">
                        ${otp}
                    </div>
                    <p><strong>This code will expire in 10 minutes.</strong></p>
                    <p>If you didn't request a password reset, please ignore this email or contact support if you have concerns.</p>
                    <p>Best regards,<br>The HubPilot Team</p>
                    <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                    <p style="font-size: 12px; color: #999;">This is an automated message, please do not reply to this email.</p>
                </div>
            `,
        };

        await mg.messages.create(process.env.MAILGUN_DOMAIN || "", messageData);
        return true;
    } catch (error) {
        console.error("Error sending password reset email:", error);
        return false;
    }
};