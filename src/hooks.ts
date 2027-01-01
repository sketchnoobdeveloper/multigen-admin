import { useCallback, useEffect, useState } from 'react';
import { ApiClient, errorMessage } from './api';
import type { ListResponse } from './types';

export interface PagedList<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
  loading: boolean;
  error: string | null;
  setOffset: (offset: number) => void;
  reload: () => void;
}

/** Fetch a paginated list route (`?limit=&offset=`) and expose reload controls. */
export function usePagedList<T>(api: ApiClient, path: string, limit = 25): PagedList<T> {
  const [offset, setOffset] = useState(0);
  const [nonce, setNonce] = useState(0);
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .request<ListResponse<T>>(`${path}?limit=${limit}&offset=${offset}`)
      .then((response) => {
        if (cancelled) return;
        setItems(response.items);
        setTotal(response.total);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, path, limit, offset, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { items, total, offset, limit, loading, error, setOffset, reload };
}

/** Fetch a single (non-paginated) resource with reload support. */
export function useResource<T>(
  api: ApiClient,
  path: string,
): {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setData: (data: T) => void;
} {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .request<T>(path)
      .then((response) => {
        if (cancelled) return;
        setData(response);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, path, nonce]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { data, loading, error, reload, setData };
}
