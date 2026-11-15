import { AccessLevel } from './access-level';

export interface UserView {
  readonly id: number;
  readonly username: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly accessLevel: AccessLevel;
}

export interface RegistrationRequest {
  readonly companyName: string;
  readonly username: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly password: string;
}

export interface LoginRequest {
  readonly username: string;
  readonly password: string;
}

export interface IdentityRequest {
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly username?: string;
  readonly password?: string;
  readonly accessLevel?: AccessLevel;
}

export interface PasswordChangeRequest {
  readonly currentPassword: string;
  readonly newPassword: string;
}
