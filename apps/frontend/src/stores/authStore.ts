import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { User, Outlet, Membership } from '@/lib/api'

interface AuthState {
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  membership: Membership | null
  setAuth: (data: { user: User; accessToken: string; membership: Membership }) => void
  setUser: (user: User) => void
  setAccessToken: (accessToken: string) => void
  setMembership: (membership: Membership) => void
  logout: () => void
  setLoading: (loading: boolean) => void
}

interface Membership {
  id: string
  userId: string
  tenantId: string
  tenant: { id: string; name: string; slug: string }
  roleId: string
  role: { name: string; permissions: string[] }
  outletId?: string
  outlet?: { id: string; name: string; code: string }
  isDefault: boolean
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: true,
      membership: null,

      setAuth: (data) =>
        set({
          user: data.user,
          accessToken: data.accessToken,
          isAuthenticated: true,
          isLoading: false,
          membership: data.membership,
        }),

      setUser: (user) =>
        set({ user }),

      setAccessToken: (accessToken) =>
        set({ accessToken }),

      setMembership: (membership) =>
        set({ membership }),

      logout: () =>
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          membership: null,
        }),

      setLoading: (isLoading) =>
        set({ isLoading }),
    }),
    {
      name: 'widya-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
        membership: state.membership,
      }),
    }
  )
)
