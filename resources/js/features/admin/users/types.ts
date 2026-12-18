import { type UserRole } from '@/types/clinic';

export interface ManagedUser {
    id: number;
    name: string;
    email: string;
    role: UserRole;
}
