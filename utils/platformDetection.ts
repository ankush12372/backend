import { Request } from 'express';

export type Platform = 'web' | 'android' | 'ios' | 'unknown';

export interface PlatformInfo {
  platform: Platform;
  isMobile: boolean;
  isWeb: boolean;
  
  userAgent: string;
}

/**
 * Detect the platform from request headers and body
 */
export function detectPlatform(req: Request): PlatformInfo {
  const userAgent = req.headers['user-agent'] || '';
  const platform = req.body.platform || req.headers['x-platform'] || req.headers['x-client-platform'];
  
  // Check for explicit platform header/body parameter
  if (platform) {
    const normalizedPlatform = platform.toString().toLowerCase();
    
    switch (normalizedPlatform) {
      case 'android':
        return {
          platform: 'android',
          isMobile: true,
          isWeb: false,
          userAgent
        };
      case 'ios':
        return {
          platform: 'ios',
          isMobile: true,
          isWeb: false,
          userAgent
        };
      case 'web':
        return {
          platform: 'web',
          isMobile: false,
          isWeb: true,
          userAgent
        };
    }
  }

  // Auto-detect from User-Agent
  if (userAgent.includes('Android')) {
    return {
      platform: 'android',
      isMobile: true,
      isWeb: false,
      userAgent
    };
  } else if (userAgent.includes('iPhone') || userAgent.includes('iPad') || userAgent.includes('iPod')) {
    return {
      platform: 'ios',
      isMobile: true,
      isWeb: false,
      userAgent
    };
  } else if (userAgent.includes('Mozilla') || userAgent.includes('Chrome') || userAgent.includes('Safari') || userAgent.includes('Firefox')) {
    return {
      platform: 'web',
      isMobile: false,
      isWeb: true,
      userAgent
    };
  }

  // Default to unknown
  return {
    platform: 'unknown',
    isMobile: false,
    isWeb: false,
    userAgent
  };
}

/**
 * Get the appropriate Google Client ID for the platform
 */
export function getGoogleClientId(platform: Platform): string {
  switch (platform) {
    case 'android':
      return process.env.GOOGLE_CLIENT_ID_ANDROID || '';
    case 'ios':
      return process.env.GOOGLE_CLIENT_ID_IOS || '';
    case 'web':
      return process.env.GOOGLE_CLIENT_ID_WEB || '';
    default:
      return process.env.GOOGLE_CLIENT_ID_WEB || '';
  }
}

/**
 * Validate if the platform is supported
 */
export function isPlatformSupported(platform: Platform): boolean {
  return platform === 'web' || platform === 'android' || platform === 'ios';
}
