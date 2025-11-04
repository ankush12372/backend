import { OAuth2Client } from "google-auth-library";

class GoogleAuthService {
  private client: OAuth2Client;

  constructor() {
    this.client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID_WEB);
  }

  async verifyGoogleToken(idToken: string) {
    try {
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: process.env.GOOGLE_CLIENT_ID_WEB
      });

      const payload = ticket.getPayload();
      if (!payload) throw new Error("Invalid Google token");

      return {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
        picture: payload.picture,
        verified_email: payload.email_verified
      };
    } catch (err:any) {
      throw new Error("Google token verification failed: " + err.message);
    }
  }
}

export default new GoogleAuthService();
