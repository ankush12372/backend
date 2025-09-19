
export interface IUser {
  id?: number;
  fullName: string;
  email: string;
  password?: string;
  termsAccepted?: boolean;
  googleId?: string;
  facebookId?: string;
  instagramId?: string;
  appleId?: string;
  avatarUrl?: string;
  loginMethod?: 'email' | 'google' | 'facebook' | 'instagram' | 'apple';
  role?: 'guest' | 'member' | 'pilot' | 'admin' | 'sub_admin';
  bioText?: string;
  interests?: any;
  skills?: any;
  bioCompleted?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUserResponse {
  status: number;
  message: string;
  data?: IUser | IUser[] | null;
  error?: string;
}


export interface JwtTokenPayload {
  id: number;
  email: string;
  role: string;
}