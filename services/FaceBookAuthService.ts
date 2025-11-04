import axios from "axios";

class FacebookAuthService {
  private appId: string;
  private appSecret: string;

  constructor() {
    this.appId = process.env.FB_APP_ID as string;
    this.appSecret = process.env.FB_APP_SECRET as string;

    if (!this.appId || !this.appSecret) {
      throw new Error("Facebook App ID or Secret is missing in environment variables");
    }
  }

  async verifyFacebookToken(accessToken: string) {
    try {
      if (!accessToken) throw new Error("Access token missing");

      const debugUrl = `https://graph.facebook.com/debug_token?input_token=${accessToken}&access_token=${this.appId}|${this.appSecret}`;
      const debugRes = await axios.get(debugUrl);
      const data = debugRes.data?.data;

      if (!data?.is_valid) {
        throw new Error("Invalid Facebook token");
      }
      const profileUrl = `https://graph.facebook.com/me?fields=id,name,email,picture&access_token=${accessToken}`;
      const profileRes = await axios.get(profileUrl);

      const fbData = profileRes.data;

      if (!fbData?.email) {
        throw new Error("Facebook account does not provide email");
      }

      return {
        id: fbData.id,
        email: fbData.email,
        name: fbData.name,
        picture: fbData.picture?.data?.url,
      };

    } catch (error: any) {
      throw new Error("Facebook token verification failed: " + (error.response?.data?.error?.message || error.message));
    }
  }
}

export default new FacebookAuthService();
