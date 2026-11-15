import { User } from '@shared/models/user.models';

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;
  user: User;
  roles: string[];
}

export interface Registration {
  companyName: string;
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}
