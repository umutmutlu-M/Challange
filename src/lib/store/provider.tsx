"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { isSupabaseConfigured } from "@/lib/config";
import type { Profile, Subscription } from "@/lib/types";
import { LocalStore } from "./local";
import { SupabaseStore } from "./supabase";
import type { DataStore, SessionUser } from "./types";

type AuthStatus = "loading" | "signed_out" | "signed_in";

interface Toast {
  id: number;
  text: string;
  tone: "ok" | "error" | "info";
}

interface AppState {
  store: DataStore;
  status: AuthStatus;
  user: SessionUser | null;
  profile: Profile | null;
  subscription: Subscription | null;
  /** Bumps after every mutation so useData() hooks refetch. */
  version: number;
  refresh: () => void;
  reloadProfile: () => Promise<Profile | null>;
  toast: (text: string, tone?: Toast["tone"]) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [store] = useState<DataStore>(() => (isSupabaseConfigured ? new SupabaseStore() : new LocalStore()));
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [version, setVersion] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const loadUserState = useCallback(
    async (u: SessionUser | null) => {
      setUser(u);
      if (!u) {
        setProfile(null);
        setSubscription(null);
        setStatus("signed_out");
        return;
      }
      try {
        const [p, s] = await Promise.all([store.getProfile(), store.getSubscription()]);
        setProfile(p);
        setSubscription(s);
      } catch {
        setProfile(null);
      }
      setStatus("signed_in");
    },
    [store],
  );

  useEffect(() => {
    let alive = true;
    store.getSessionUser().then((u) => {
      if (alive) void loadUserState(u);
    });
    const off = store.onAuthChange((u) => {
      if (alive) void loadUserState(u);
    });
    return () => {
      alive = false;
      off();
    };
  }, [store, loadUserState]);

  const reloadProfile = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([store.getProfile(), store.getSubscription()]);
      setProfile(p);
      setSubscription(s);
      return p;
    } catch {
      return null;
    }
  }, [store]);

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const value = useMemo(
    () => ({ store, status, user, profile, subscription, version, refresh, reloadProfile, toast }),
    [store, status, user, profile, subscription, version, refresh, reloadProfile, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.tone}`}>
            {t.text}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside <AppProvider>");
  return v;
}

export interface DataState<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/** Fetch with the current store; refetches when deps change or after any refresh(). */
export function useData<T>(fn: (store: DataStore) => Promise<T>, deps: unknown[] = []): DataState<T> {
  const { store, version, status } = useApp();
  const [tick, setTick] = useState(0);
  // Loading is derived: the request key changes, and stays "loading" until a result for that key lands.
  const key = `${version}|${tick}|${deps.map((d) => String(d)).join("|")}`;
  const [state, setState] = useState<{ key: string | null; data: T | undefined; error: string | null }>({ key: null, data: undefined, error: null });
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    if (status !== "signed_in") return;
    let alive = true;
    fnRef.current(store)
      .then((data) => {
        if (alive) setState({ key, data, error: null });
      })
      .catch((e: unknown) => {
        if (alive) setState((s) => ({ key, data: s.data, error: e instanceof Error ? e.message : "Beklenmeyen bir hata oluştu." }));
      });
    return () => {
      alive = false;
    };
  }, [store, status, key]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data: state.data, error: state.error, loading: state.key !== key, reload };
}

/** A timestamp fixed for the component's lifetime: keeps render pure (no Date.now() in render). */
export function useNow(): number {
  const [now] = useState(() => Date.now());
  return now;
}

/** Wraps a mutation: runs it, refreshes data, reports errors as a toast. */
export function useAction() {
  const { store, refresh, toast } = useApp();
  return useCallback(
    async <T,>(fn: (s: DataStore) => Promise<T>, success?: string): Promise<T | undefined> => {
      try {
        const r = await fn(store);
        refresh();
        if (success) toast(success);
        return r;
      } catch (e) {
        toast(e instanceof Error ? e.message : "İşlem tamamlanamadı.", "error");
        return undefined;
      }
    },
    [store, refresh, toast],
  );
}
