import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, Workspace } from '../types';
import { authApi } from '../services/api';

interface AuthStore {
  user: User | null;
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  token: string | null;
  isLoading: boolean;

  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setWorkspaces: (workspaces: Workspace[]) => void;
  setCurrentWorkspace: (workspace: Workspace | null) => void;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  loadUser: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      workspaces: [],
      currentWorkspace: null,
      token: null,
      isLoading: true,

      setToken: (token) => {
        if (token) {
          localStorage.setItem('token', token);
        } else {
          localStorage.removeItem('token');
        }
        set({ token });
      },

      setUser: (user) => set({ user }),

      setWorkspaces: (workspaces) => set({ workspaces }),

      setCurrentWorkspace: (workspace) => {
        if (workspace) {
          localStorage.setItem('workspaceId', workspace.id);
        } else {
          localStorage.removeItem('workspaceId');
        }
        set({ currentWorkspace: workspace });
      },

      login: async (email: string, password: string) => {
        const response = await authApi.login(email, password);
        const { user, workspaces, token } = response.data.data as {
          user: User;
          workspaces: Workspace[];
          token: string;
        };

        get().setToken(token);
        get().setUser(user);
        get().setWorkspaces(workspaces);

        if (workspaces.length > 0) {
          get().setCurrentWorkspace(workspaces[0]);
        }
      },

      logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('workspaceId');
        set({
          user: null,
          workspaces: [],
          currentWorkspace: null,
          token: null,
        });
      },

      loadUser: async () => {
        const token = localStorage.getItem('token');

        if (!token) {
          set({ isLoading: false });
          return;
        }

        try {
          set({ isLoading: true });
          const response = await authApi.me();
          const data = response.data.data as {
            id: string;
            email: string;
            name: string;
            role: string;
            workspaces: Workspace[];
          };

          set({
            user: {
              id: data.id,
              email: data.email,
              name: data.name,
              role: data.role as User['role'],
            },
            workspaces: data.workspaces,
            token,
          });

          const savedWorkspaceId = localStorage.getItem('workspaceId');
          const workspace = data.workspaces.find((w) => w.id === savedWorkspaceId) || data.workspaces[0];

          if (workspace) {
            get().setCurrentWorkspace(workspace);
          }
        } catch {
          get().logout();
        } finally {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ token: state.token }),
    }
  )
);

// Lead filters store
interface LeadFiltersStore {
  status: string | null;
  temperature: string | null;
  nicheId: string | null;
  campaignId: string | null;
  search: string;
  page: number;

  setFilter: (key: string, value: string | null) => void;
  setSearch: (search: string) => void;
  setPage: (page: number) => void;
  resetFilters: () => void;
}

export const useLeadFiltersStore = create<LeadFiltersStore>((set) => ({
  status: null,
  temperature: null,
  nicheId: null,
  campaignId: null,
  search: '',
  page: 1,

  setFilter: (key, value) => set({ [key]: value, page: 1 }),
  setSearch: (search) => set({ search, page: 1 }),
  setPage: (page) => set({ page }),
  resetFilters: () =>
    set({
      status: null,
      temperature: null,
      nicheId: null,
      campaignId: null,
      search: '',
      page: 1,
    }),
}));
