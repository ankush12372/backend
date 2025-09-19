import { cleanupExpiredOtps } from './otpCleanup';

/**
 * Setup recurring tasks
 */
export const setupScheduledTasks = (): void => {
  // Run OTP cleanup every 5 minutes
  setInterval(async () => {
    await cleanupExpiredOtps();
  }, 5 * 60 * 1000); // 5 minutes in milliseconds

  // Run cleanup immediately on startup
  cleanupExpiredOtps().catch(err => 
    console.error('Failed initial OTP cleanup:', err)
  );
  
  console.log('📅 Scheduled tasks initialized');
};