'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '@/lib/axios';
import { useAuth } from '@/providers/auth-provider';
import type { FavoriteType } from '@/lib/favorites';

interface FavoritesContextValue {
  ready: boolean;
  isSaved: (type: FavoriteType, id: string) => boolean;
  // Trả về trạng thái mới; ném lỗi nếu API thất bại (đã tự hoàn tác)
  toggle: (type: FavoriteType, id: string) => Promise<boolean>;
}

const FavoritesContext = createContext<FavoritesContextValue>({
  ready: false,
  isSaved: () => false,
  toggle: async () => false,
});

const keyOf = (type: FavoriteType, id: string) => `${type}:${id}`;

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!user) {
      setSaved(new Set());
      setReady(true);
      return;
    }
    let cancelled = false;
    setReady(false);
    api
      .get('/favorites')
      .then((res) => {
        if (cancelled) return;
        const items: { type: FavoriteType; id: string }[] = res.data?.data ?? [];
        setSaved(new Set(items.map((i) => keyOf(i.type, i.id))));
      })
      .catch(() => {
        if (!cancelled) setSaved(new Set());
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const isSaved = useCallback((type: FavoriteType, id: string) => saved.has(keyOf(type, id)), [saved]);

  const toggle = useCallback(
    async (type: FavoriteType, id: string) => {
      const key = keyOf(type, id);
      const next = !saved.has(key);
      const apply = (on: boolean) =>
        setSaved((prev) => {
          const copy = new Set(prev);
          if (on) copy.add(key);
          else copy.delete(key);
          return copy;
        });

      apply(next);
      try {
        if (next) await api.post('/favorites', { type, id });
        else await api.delete('/favorites', { data: { type, id } });
        return next;
      } catch (error) {
        apply(!next);
        throw error;
      }
    },
    [saved]
  );

  const value = useMemo(() => ({ ready, isSaved, toggle }), [ready, isSaved, toggle]);
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export const useFavorites = () => useContext(FavoritesContext);
