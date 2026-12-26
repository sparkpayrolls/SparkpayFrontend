import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { notifyLoadError } from 'src/helpers/errors/notify-error';
import { Audit, PaginateParams, Response } from 'src/api/types';
import { useAppSelector } from 'src/redux/hooks';

export const useAuditLogs = () => {
  const administrator = useAppSelector((state) => state.administrator);
  const [auditLogs, setAuditLogs] = useState<Response<Audit[]>>();
  const [params, setParams] = useState<PaginateParams>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    $api.audit
      .getLogs(params)
      .then(setAuditLogs)
      .catch((error) => {
        notifyLoadError(error, 'Audit trail not loaded');
      })
      .finally(() => setLoading(false));
  }, [administrator, params]);

  return { auditLogs, loading, setParams };
};
