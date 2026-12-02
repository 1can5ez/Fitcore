import { authService } from '@/features/auth/services/authService';
export function useAuth() {
  return authService.getCurrentUser();
}
