export type UserRole = 'USER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';

export interface Profile {
  id: string;
  full_name: string | null;
  email: string | null;
  role: UserRole;
  status: AccountStatus;
  created_at: string;
}
