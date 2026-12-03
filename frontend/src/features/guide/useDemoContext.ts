import { useEffect, useState } from 'react';
import { ApiError, get } from '../../api/client';
import type { Context } from '../succession/types';
export function useDemoContext(enabled = true) {
  const [state, setState] = useState<{
    status: 'loading' | 'none' | 'active' | 'unavailable';
    context?: Context;
  }>({ status: 'loading' });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void get<Context>('/demo/context', undefined, undefined, controller.signal)
      .then((context) => {
        if (!controller.signal.aborted) setState({ status: 'active', context });
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setState({ status: e instanceof ApiError && e.status === 401 ? 'none' : 'unavailable' });
      });
    return () => controller.abort();
  }, [enabled]);
  return state;
}
