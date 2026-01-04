import { useState, useCallback } from 'react';
import { AxiosError } from 'axios';
import toast from 'react-hot-toast';

interface UseApiOptions {
  showErrorToast?: boolean;
  showSuccessToast?: boolean;
  successMessage?: string;
}

interface UseApiResult<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  execute: (...args: unknown[]) => Promise<T | null>;
  reset: () => void;
}

export function useApi<T>(
  apiFunction: (...args: unknown[]) => Promise<{ data: { data: T } }>,
  options: UseApiOptions = {}
): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    showErrorToast = true,
    showSuccessToast = false,
    successMessage,
  } = options;

  const execute = useCallback(
    async (...args: unknown[]): Promise<T | null> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await apiFunction(...args);
        const result = response.data.data;
        setData(result);

        if (showSuccessToast && successMessage) {
          toast.success(successMessage);
        }

        return result;
      } catch (err) {
        const axiosError = err as AxiosError<{ error?: string }>;
        const errorMessage =
          axiosError.response?.data?.error || 'An error occurred';
        setError(errorMessage);

        if (showErrorToast) {
          toast.error(errorMessage);
        }

        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [apiFunction, showErrorToast, showSuccessToast, successMessage]
  );

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setIsLoading(false);
  }, []);

  return { data, isLoading, error, execute, reset };
}

// Debounce hook
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useState(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  });

  return debouncedValue;
}

// Polling hook
export function usePolling(
  callback: () => Promise<void>,
  interval: number,
  enabled: boolean = true
) {
  useState(() => {
    if (!enabled) return;

    const id = setInterval(callback, interval);
    return () => clearInterval(id);
  });
}
