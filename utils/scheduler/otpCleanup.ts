import otpService from '../../services/otpService';

/**
 * Cleanup expired OTPs from the database
 */
export const cleanupExpiredOtps = async (): Promise<void> => {
  try {
    const deletedCount = await otpService.cleanupExpiredOtps();
    if (deletedCount > 0) {
      console.log(`🧹 Cleaned up ${deletedCount} expired OTP records`);
    }
  } catch (error) {
    console.error('❌ Error cleaning up expired OTPs:', error);
  }
};