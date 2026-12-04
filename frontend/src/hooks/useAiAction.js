import { useCallback, useState } from 'react';
import { apiRequest } from '../utils/api';

// Runs a one-shot AI request and tracks loading / error / result.
// resultKey is the field of the JSON response to keep (e.g. "plan").
export function useAiAction(path, resultKey) {
  const [state, setState] = useState({ loading: false, error: '', result: '' });

  const run = useCallback(async body => {
    setState({ loading: true, error: '', result: '' });

    try {
      const data = await apiRequest(path, { method: 'POST', body });
      setState({ loading: false, error: '', result: data[resultKey] || '' });
    } catch (error) {
      setState({ loading: false, error: error.message, result: '' });
    }
  }, [path, resultKey]);

  const reset = useCallback(() => setState({ loading: false, error: '', result: '' }), []);

  return { ...state, run, reset };
}
