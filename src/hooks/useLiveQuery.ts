import { useEffect, useState } from 'react';
import { subscribeToDataChanges } from '../services/events';

// Runs a query now, and again whenever any write happens or the deps change.
// Returns null until the first result arrives.
export function useLiveQuery<T>(query: () => T, deps: unknown[] = []): T | null {
  const [data, setData] = useState<T | null>(null);

  useEffect(() => {
    let active = true;

    const run = () => {
      try {
        if (active) setData(query());
      } catch (err) {
        console.error('Query failed', err);
      }
    };

    run();
    const unsubscribe = subscribeToDataChanges(run);

    return () => {
      active = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return data;
}
