import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { Administrator } from 'src/api/types';
import { notifyLoadError } from 'src/helpers/errors/notify-error';

/** The organisation's administrators, for someone allowed to list them. */
export const useAdministrators = (allowed: boolean) => {
  const [administrators, setAdministrators] = useState<Administrator[]>([]);

  useEffect(() => {
    if (!allowed) return undefined;
    let current = true;
    $api.admin
      .getAdministrators({ limit: 100 })
      .then(({ data }) => current && setAdministrators(data))
      .catch(
        (error) =>
          current && notifyLoadError(error, 'Administrators not loaded'),
      );

    return () => {
      current = false;
    };
  }, [allowed]);

  return administrators;
};
