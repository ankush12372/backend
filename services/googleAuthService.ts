import { OAuth2Client } from 'google-auth-library';

interface GoogleUserInfo {
  id: string;
  email: string;
  name: string;
  picture?: string;
  verified_email: boolean;
}

interface PlatformInfo {
  platform: 'web' | 'android' | 'ios';
  clientId: string;
}

class GoogleAuthService {
  private webClient: OAuth2Client;
  private androidClient: OAuth2Client;
  private iosClient: OAuth2Client;

  constructor() {
    // Initialize OAuth2 clients for different platforms
    this.webClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID_WEB);
    this.androidClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID_ANDROID);
    this.iosClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID_IOS);
  }

  /**
   * Detect platform from request headers or body
   */
  private detectPlatform(req: any): PlatformInfo {
    const userAgent = req.headers['user-agent'] || '';
    const platform = req.body.platform || req.headers['x-platform'];
    
    // Check for explicit platform header
    if (platform) {
      switch (platform.toLowerCase()) {
        case 'android':
          return {
            platform: 'android',
            clientId: process.env.GOOGLE_CLIENT_ID_ANDROID || ''
          };
        case 'ios':
          return {
            platform: 'ios',
            clientId: process.env.GOOGLE_CLIENT_ID_IOS || ''
          };
        case 'web':
        default:
          return {
            platform: 'web',
            clientId: process.env.GOOGLE_CLIENT_ID_WEB || ''
          };
      }
    }

    // Auto-detect from User-Agent
    if (userAgent.includes('Android')) {
      return {
        platform: 'android',
        clientId: process.env.GOOGLE_CLIENT_ID_ANDROID || ''
      };
    } else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) {
      return {
        platform: 'ios',
        clientId: process.env.GOOGLE_CLIENT_ID_IOS || ''
      };
    }

    // Default to web
    return {
      platform: 'web',
      clientId: process.env.GOOGLE_CLIENT_ID_WEB || ''
    };
  }

  /**
   * Get the appropriate OAuth2 client based on platform
   */
  private getClient(platform: 'web' | 'android' | 'ios'): OAuth2Client {
    switch (platform) {
      case 'android':
        return this.androidClient;
      case 'ios':
        return this.iosClient;
      case 'web':
      default:
        return this.webClient;
    }
  }

  /**
   * Verify Google ID token and extract user information
   */
  async verifyGoogleToken(idToken: string, req: any): Promise<GoogleUserInfo> {
    try {
      const platformInfo = this.detectPlatform(req);
      const client = this.getClient(platformInfo.platform);

      // Verify the token
      const ticket = await client.verifyIdToken({
        idToken: idToken,
        audience: platformInfo.clientId,
      });

      const payload = ticket.getPayload();
      
      if (!payload) {
        throw new Error('Invalid token payload');
      }

      // Extract user information
      const userInfo: GoogleUserInfo = {
        id: payload.sub,
        email: payload.email || '',
        name: payload.name || '',
        picture: payload.picture,
        verified_email: payload.email_verified || false,
      };

      // Validate required fields
      if (!userInfo.id || !userInfo.email) {
        throw new Error('Missing required user information from Google token');
      }

      return userInfo;
    } catch (error) {
      console.error('Google token verification failed:', error);
      throw new Error(`Google token verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Verify Google access token (alternative method for some implementations)
   */
  async verifyAccessToken(accessToken: string): Promise<GoogleUserInfo> {
    try {
      const response = await fetch(`https://www.googleapis.com/oauth2/v2/userinfo?access_token=${accessToken}`);
      
      if (!response.ok) {
        throw new Error('Failed to fetch user info from Google');
      }

      const userInfo = await response.json();
      
      return {
        id: userInfo.id,
        email: userInfo.email,
        name: userInfo.name,
        picture: userInfo.picture,
        verified_email: userInfo.verified_email,
      };
    } catch (error) {
      console.error('Google access token verification failed:', error);
      throw new Error(`Google access token verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Validate environment variables
   */
  validateEnvironment(): boolean {
    const requiredVars = [
      'GOOGLE_CLIENT_ID_WEB',
      'GOOGLE_CLIENT_ID_ANDROID',
      'GOOGLE_CLIENT_ID_IOS'
    ];

    const missingVars = requiredVars.filter(varName => !process.env[varName]);
    
    if (missingVars.length > 0) {
      console.error('Missing required Google OAuth environment variables:', missingVars);
      return false;
    }

    return true;
  }
}

export default new GoogleAuthService();
