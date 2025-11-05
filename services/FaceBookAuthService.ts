import axios from "axios";

class FacebookAuthService {
  private appId: string;
  private appSecret: string;

  constructor() {
    this.appId = process.env.FB_APP_ID as string;
    this.appSecret = process.env.FB_APP_SECRET as string;

    if (!this.appId || !this.appSecret) {
      throw new Error("Facebook App ID or Secret not configured");
    }
  }

  async verifyFacebookToken(accessToken: string) {
    try {
      const debugUrl = `https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${this.appId}|${this.appSecret}`;
      const debugRes = await axios.get(debugUrl);

      const isValid = debugRes?.data?.data?.is_valid;
      if (!isValid) throw new Error("Invalid Facebook token");

      const profileUrl =
        `https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${accessToken}`;
      const profileRes = await axios.get(profileUrl);

      const user = profileRes.data;

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture?.data?.url,
      };
    } catch (err: any) {
      throw new Error("Facebook token verification failed: " + err.message);
    }
  }
}

export default new FacebookAuthService();
