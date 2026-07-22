import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { ProviderName } from "../lib/api";

export interface QueryHistoryEntry {
  id: string;
  query: string;
  brand: string;
  product?: string;
  domain?: string;
  providers: ProviderName[];
  createdAt: string;
}

type ThemeMode = "dark" | "light";
type ProviderFilter = ProviderName | "all";

interface UIState {
  theme: ThemeMode;
  commandPaletteOpen: boolean;
  selectedProviders: ProviderName[];
  workspaceProviderFilter: ProviderFilter;
  rawResponsesOpen: boolean;
  queryHistory: QueryHistoryEntry[];
  geoChecklist: Record<string, boolean>;
  setTheme: (theme: ThemeMode) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSelectedProviders: (providers: ProviderName[]) => void;
  toggleSelectedProvider: (provider: ProviderName) => void;
  setWorkspaceProviderFilter: (provider: ProviderFilter) => void;
  toggleRawResponses: (force?: boolean) => void;
  addQueryHistory: (entry: Omit<QueryHistoryEntry, "id" | "createdAt"> & Partial<Pick<QueryHistoryEntry, "id" | "createdAt">>) => void;
  removeQueryHistory: (id: string) => void;
  setGeoChecklistItem: (id: string, checked: boolean) => void;
}

const MAX_QUERY_HISTORY = 10;
const DEFAULT_PROVIDERS: ProviderName[] = ["openai", "anthropic", "gemini"];

function buildHistoryId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `history-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: "dark",
      commandPaletteOpen: false,
      selectedProviders: DEFAULT_PROVIDERS,
      workspaceProviderFilter: "all",
      rawResponsesOpen: false,
      queryHistory: [],
      geoChecklist: {},
      setTheme: (theme) => set({ theme }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setSelectedProviders: (selectedProviders) =>
        set({ selectedProviders: selectedProviders.length > 0 ? selectedProviders : DEFAULT_PROVIDERS }),
      toggleSelectedProvider: (provider) =>
        set((state) => {
          const exists = state.selectedProviders.includes(provider);
          if (exists && state.selectedProviders.length === 1) {
            return state;
          }
          return {
            selectedProviders: exists
              ? state.selectedProviders.filter((item) => item !== provider)
              : [...state.selectedProviders, provider],
          };
        }),
      setWorkspaceProviderFilter: (workspaceProviderFilter) => set({ workspaceProviderFilter }),
      toggleRawResponses: (force) =>
        set((state) => ({ rawResponsesOpen: typeof force === "boolean" ? force : !state.rawResponsesOpen })),
      addQueryHistory: (entry) =>
        set((state) => {
          const nextEntry: QueryHistoryEntry = {
            id: entry.id ?? buildHistoryId(),
            createdAt: entry.createdAt ?? new Date().toISOString(),
            brand: entry.brand,
            query: entry.query,
            product: entry.product,
            domain: entry.domain,
            providers: entry.providers,
          };

          return {
            queryHistory: [
              nextEntry,
              ...state.queryHistory.filter(
                (item) => !(item.query === nextEntry.query && item.brand === nextEntry.brand && item.product === nextEntry.product),
              ),
            ].slice(0, MAX_QUERY_HISTORY),
          };
        }),
      removeQueryHistory: (id) =>
        set((state) => ({
          queryHistory: state.queryHistory.filter((item) => item.id !== id),
        })),
      setGeoChecklistItem: (id, checked) =>
        set((state) => ({
          geoChecklist: {
            ...state.geoChecklist,
            [id]: checked,
          },
        })),
    }),
    {
      name: "vem-ui-store",
      storage: createJSONStorage(() => window.localStorage),
      partialize: (state) => ({
        theme: state.theme,
        selectedProviders: state.selectedProviders,
        workspaceProviderFilter: state.workspaceProviderFilter,
        rawResponsesOpen: state.rawResponsesOpen,
        queryHistory: state.queryHistory,
        geoChecklist: state.geoChecklist,
      }),
    },
  ),
);
