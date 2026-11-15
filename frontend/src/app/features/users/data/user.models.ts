import { User } from '@shared/models/user.models';
import { AccessLevel } from '@shared/models/access-level';

export interface UserPage {
  content: User[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface NewUser {
  username: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  accessLevel: AccessLevel;
}
