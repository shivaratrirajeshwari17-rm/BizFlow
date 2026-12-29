import { useCallback, useState } from 'react';

export default function useOnFetch() {
  const [result, setResult] = useState<unknown>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const onFetch = useCallback(async (callback: Promise<unknown> | (() => Promise<unknown>)) => {
    setIsLoading(true);
    setIsSuccess(false);
    try {
      const response = (typeof callback === 'function' ? await callback() : await callback) as
        | { success?: boolean; result?: unknown }
        | unknown;

      if (response && typeof response === 'object' && 'success' in response) {
        const envelope = response as { success?: boolean; result?: unknown };
        setResult(envelope.result);
        setIsSuccess(envelope.success === true);
      } else {
        setResult(response);
        setIsSuccess(true);
      }
    } catch (e) {
      setResult(e);
      setIsSuccess(false);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { result, isSuccess, isLoading, onFetch };
}
