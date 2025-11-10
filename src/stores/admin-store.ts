import { create } from 'zustand';
interface AdminState {
  isAuthenticated: boolean;
  login: () => void;
  logout: () => void;
  checkAuth: () => void;
}
export const useAdminStore = create<AdminState>((set) => ({
  isAuthenticated: false,
  login: () => {
    try {
      sessionStorage.setItem('dharma_admin_auth', 'true');
      set({ isAuthenticated: true });
    } catch (error) {
      console.error("Could not set auth status in sessionStorage", error);
    }
  },
  logout: () => {
    try {
      sessionStorage.removeItem('dharma_admin_auth');
    } catch (error) {
      console.error("Could not remove auth status from sessionStorage", error);
    }
    set({ isAuthenticated: false });
  },
  checkAuth: () => {
    try {
      const authStatus = sessionStorage.getItem('dharma_admin_auth');
      if (authStatus === 'true') {
        set({ isAuthenticated: true });
      } else {
        set({ isAuthenticated: false });
      }
    } catch (error) {
      console.error("Could not check auth status in sessionStorage", error);
      set({ isAuthenticated: false });
    }
  },
}));
// Initialize auth state on application load
useAdminStore.getState().checkAuth();