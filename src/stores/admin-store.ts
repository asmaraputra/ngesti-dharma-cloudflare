import { create } from 'zustand';
interface AdminState {
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  login: (onSuccess?: () => void) => Promise<void>;
  logout: (onSuccess?: () => void) => Promise<void>;
  checkAuth: () => Promise<void>;
}
export const useAdminStore = create<AdminState>((set) => ({
  isAuthenticated: false,
  isCheckingAuth: true, // Start as true, will be set to false after check
  login: async (onSuccess?: () => void) => {
    set({ isAuthenticated: true });
    onSuccess?.();
  },
  logout: async (onSuccess?: () => void) => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' });
    } catch (error) {
      console.error('Logout failed:', error);
    }
    set({ isAuthenticated: false });
    onSuccess?.();
  },
  checkAuth: async () => {
    set({ isCheckingAuth: true });
    try {
      const response = await fetch('/api/admin/check', {
        credentials: 'include', // Important: include cookies
      });
      if (response.ok) {
        const data = await response.json() as { success: boolean; data: { isAuthenticated: boolean } };
        set({ isAuthenticated: data.data?.isAuthenticated ?? false, isCheckingAuth: false });
      } else {
        set({ isAuthenticated: false, isCheckingAuth: false });
      }
    } catch (error) {
      console.error('Auth check failed:', error);
      set({ isAuthenticated: false, isCheckingAuth: false });
    }
  },
}));