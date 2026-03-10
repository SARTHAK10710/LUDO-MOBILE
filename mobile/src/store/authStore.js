import { create } from 'zustand';

const useAuthStore = create((set, get) => ({
  user: null,
  profile: null,
  isAuthenticated: false,
  isLoading: true,
  token: null,

  setUser: (user) =>
    set({
      user,
      isAuthenticated: !!user,
      isLoading: false,
    }),

  setProfile: (profile) => set({ profile }),

  setToken: (token) => set({ token }),

  logout: () =>
    set({
      user: null,
      profile: null,
      isAuthenticated: false,
      token: null,
    }),

  setLoading: (isLoading) => set({ isLoading }),
}));

export default useAuthStore;
