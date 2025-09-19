import prisma from '../config/database';
import { IOtp } from '../interfaces/otp.interface';

class OtpService {
  /**
   * Generate a random 4-digit OTP
   */
  generateOtp(): string {
    return Math.floor(1000 + Math.random() * 9000).toString();
  }

  /**
   * Create or update OTP for a user
   * @param email - User email
   * @returns - Generated OTP with expiration time
   */
  async createOtp(email: string): Promise<IOtp> {
    const otp = this.generateOtp();
    
    // Set expiration time to 10 minutes from now
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10);

    // Check if OTP record already exists for this email
    const existingOtp = await prisma.otp.findUnique({
      where: { email }
    });

    if (existingOtp) {
      // Update existing OTP
      return prisma.otp.update({
        where: { email },
        data: {
          otp,
          expiresAt
        }
      });
    } else {
      // Create new OTP
      return prisma.otp.create({
        data: {
          email,
          otp,
          expiresAt
        }
      });
    }
  }

  /**
   * Verify if an OTP is valid for a given email
   * @param email - User email
   * @param otpCode - OTP code to verify
   * @returns - Boolean indicating if OTP is valid
   */
  async verifyOtp(email: string, otpCode: string): Promise<boolean> {
    try {
      const otpRecord = await prisma.otp.findUnique({
        where: { email }
      });

      if (!otpRecord) {
        return false;
      }

      // Check if OTP is expired
      if (new Date() > otpRecord.expiresAt) {
        // Delete expired OTP
        await this.deleteOtp(email);
        return false;
      }

      // await this.deleteOtp(email);

      // Check if OTP matches
      return otpRecord.otp === otpCode;
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return false;
    }
  }

  /**
   * Delete an OTP record for a given email
   * @param email - User email
   * @returns - Boolean indicating if deletion was successful
   */
  async deleteOtp(email: string): Promise<boolean> {
    try {
      await prisma.otp.delete({
        where: { email }
      });
      return true;
    } catch (error) {
      console.error('Error deleting OTP:', error);
      return false;
    }
  }

  /**
   * Clean up all expired OTPs
   * @returns - Number of deleted OTP records
   */
  async cleanupExpiredOtps(): Promise<number> {
    try {
      const now = new Date();
      const result = await prisma.otp.deleteMany({
        where: {
          expiresAt: {
            lt: now
          }
        }
      });
      return result.count;
    } catch (error) {
      console.error('Error cleaning up expired OTPs:', error);
      return 0;
    }
  }
}

export default new OtpService();