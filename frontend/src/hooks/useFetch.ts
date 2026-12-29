import { useCallback, useEffect, useState } from 'react';

function useFetchData(fetchFunction: () => Promise<unknown>) {
  const [data, setData] = useState<unknown>(null);
  const [isLoading, setLoading] = useState<boolean>(true);
  const [isSuccess, setSuccess] = useState<boolean>(false);
  const [error, setError] = useState<unknown>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setSuccess(false);
    try {
      const response = (await fetchFunction()) as { success?: boolean; result?: unknown } | unknown;
      if (response && typeof response === 'object' && 'success' in response) {
        const envelope = response as { success?: boolean; result?: unknown };
        setData(envelope.result);
        setSuccess(envelope.success === true);
      } else {
        setData(response);
        setSuccess(true);
      }
    } catch (e) {
      setError(e);
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  }, [fetchFunction]);

  useEffect(() => {
    fetchData();
    // Run once on mount; callers can invoke fetchData() to refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { data, result: data, isLoading, isSuccess, error, fetchData };
}

export default function useFetch(fetchFunction: () => Promise<unknown>) {
  return useFetchData(fetchFunction);
}
