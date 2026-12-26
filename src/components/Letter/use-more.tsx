import { useCallback, useEffect, useState } from 'react';
import { PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '../Button/Button.component';

type Page<T> = { data: T[]; meta?: PaginationMeta };

/** A short list with a "Show more" button. `load` must not change. */
export const useMore = <T extends { id: string }>(
  // eslint-disable-next-line no-unused-vars
  load: (page: number) => Promise<Page<T>>,
  enabled: boolean,
) => {
  const [items, setItems] = useState<T[]>([]);
  const [next, setNext] = useState<number | null>(1);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );

  const show = useCallback(
    async (page: number) => {
      setStatus('loading');
      try {
        const { data, meta } = await load(page);
        // a new row can push one we have onto the next page
        setItems((shown) => [
          ...shown,
          ...data.filter(({ id }) => !shown.some((item) => item.id === id)),
        ]);
        setNext(meta?.hasNextPage ? page + 1 : null);
        setStatus('ready');
      } catch (error) {
        setStatus('failed');
        notifyError(error, 'List not loaded');
      }
    },
    [load],
  );

  useEffect(() => {
    if (enabled) show(1);
  }, [enabled, show]);

  return {
    items,
    isEmpty: status === 'ready' && items.length === 0,
    more:
      next && status !== 'loading' ? (
        <Button
          label={status === 'failed' ? 'Try again' : 'Show more'}
          onClick={() => show(next)}
        />
      ) : null,
  };
};
