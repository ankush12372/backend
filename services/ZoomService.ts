import axios from "axios";

class ZoomService {
    private token: string | null = null;
    private tokenExpiresAt: number = 0;

    private async generateAccessToken() {
        const now = Math.floor(Date.now() / 1000);

        if (this.token && now < this.tokenExpiresAt) {
            return this.token;
        }

        const response = await axios.post(
            `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${process.env.ZOOM_ACCOUNT_ID}`,
            {},
            {
                headers: {
                    Authorization:
                        "Basic " +
                        Buffer.from(
                            `${process.env.ZOOM_CLIENT_ID}:${process.env.ZOOM_CLIENT_SECRET}`
                        ).toString("base64"),
                    "Content-Type": "application/x-www-form-urlencoded",
                },
            }
        );

        this.token = response.data.access_token;
        this.tokenExpiresAt = now + response.data.expires_in - 60;

        return this.token;
    }


    // Create public Zoom Meeting
    public async createMeeting(topic: string, startTime: string, duration: number = 30) {
        const accessToken = await this.generateAccessToken();

        const response = await axios.post(
            `https://api.zoom.us/v2/users/me/meetings`,
            {
                topic,
                type: 2,
                start_time: startTime,
                duration,
                timezone: "UTC",
                settings: {
                    host_video: true,
                    participant_video: true,
                    join_before_host: true,
                    waiting_room: false,
                },
            },
            {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    "Content-Type": "application/json",
                },
            }
        );

        return response.data;
    }
}

export default new ZoomService();
