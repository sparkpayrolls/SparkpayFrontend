import NiceModal from '@ebay/nice-modal-react';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LeaveBalanceChange, PaginationMeta } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { longDate } from './leave-request.helpers';

export const BalanceHistoryModal = NiceModal.create(
  (props: { employeeId: string; name: string; year: number }) => (
    <ModalLayout title={`Every change for ${props.name}`}>
      {() => <BalanceHistory {...props} />}
    </ModalLayout>
  ),
);

/** Every change to one person's balances in a year, newest first (M04-10). */
export const BalanceHistory = ({
  employeeId,
  year,
}: {
  employeeId: string;
  year: number;
}) => {
  const [changes, setChanges] = useState<LeaveBalanceChange[] | null>(null);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setFailed(null);
    $api.leave
      .getBalanceHistory(employeeId, { year, page, limit: 20 })
      .then((res) => {
        if (!isCurrent) return;
        setChanges((now) =>
          page === 1 ? res.data : [...(now || []), ...res.data],
        );
        setMeta(res.meta);
      })
      .catch((thrown) => isCurrent && setFailed(thrown));

    return () => {
      isCurrent = false;
    };
  }, [employeeId, year, page, version]);

  if (failed) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failed} title="Changes not loaded" />
        <Button label="Try again" onClick={() => setVersion((n) => n + 1)} />
      </div>
    );
  }
  if (!changes) return <p role="status">Loading the changes</p>;

  return (
    <div className="onboarding-fields">
      {changes.length === 0 && (
        <p className="leave__hint">{`Nothing has changed in ${year}.`}</p>
      )}
      <ul className="leave-people">
        {changes.map((change, index) => (
          <li
            key={`${change.at} ${change.policyId} ${index}`}
            className="leave-people__row"
          >
            <span>
              <strong>{change.text}</strong>
              <span className="leave__hint">
                {`${change.policyName}, ${longDate(change.at)}${
                  change.reason ? `. ${change.reason}` : ''
                }`}
              </span>
            </span>
            <span className="leave-change">
              {`${change.days > 0 ? '+' : ''}${change.days}`}
            </span>
          </li>
        ))}
      </ul>
      {meta?.hasNextPage && (
        <Button label="Show more" onClick={() => setPage((now) => now + 1)} />
      )}
    </div>
  );
};
