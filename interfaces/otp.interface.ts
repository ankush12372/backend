export interface IOtp {
  id?: number;
  email: string;
  otp: string;
  createdAt?: Date;
  expiresAt: Date;
}

export interface IOtpResponse {
  status: number;
  message: string;
  data?: IOtp | IOtp[] | null;
  error?: string;
}