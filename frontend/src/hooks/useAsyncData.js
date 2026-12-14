import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Manages async data fetching with initial skeleton support and silent background refresh.
 */
export function useAsyncData(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const hasLoadedRef = useRef(false);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent && !hasLoadedRef.current) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);

      try {
        const result = await fetcher();
        setData(result);
        hasLoadedRef.current = true;
      } catch (err) {
        setError(err.message || 'Failed to load data.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps
  );

  useEffect(() => {
    hasLoadedRef.current = false;
    load({ silent: false });
  }, [load]);

  return {
    data,
    setData,
    loading,
    refreshing,
    error,
    refetch: (opts) => load(opts),
  };
}
