import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LeaveRequest } from 'src/api/types';
import { formatDate } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { LEAVE_PAY_PROBLEMS } from './leave-pay-problems';
import {
  datesText,
  daysText,
  LEAVE_STATUSES,
  monthLabel,
  naira,
  recordedByText,
} from './leave-request.helpers';

interface LeaveDetailsProps {
  requestId: string;
  /** outside an approval, which shows its own */
  showStatus?: boolean;
  canCancel?: boolean;
  onCancelled?: () => void;
  /** M04-12: Payroll read; the leave allowance shows only then */
  canSeePay?: boolean;
}

const ALLOWANCE_STATE: Record<string, string> = {
  expected: 'Comes with this leave once it is approved',
  waiting: 'Waiting for a payroll to open',
  posted: 'In pay',
  paid: 'Paid',
};

/**
 * The leave allowance that comes with this leave (M04-12). The server sends
 * it only to someone who can see pay; it is shown only to them as well.
 */
export const LeaveAllowanceBox = ({
  allowance,
  canSeePay,
}: {
  allowance?: LeaveRequest['leaveAllowance'];
  canSeePay?: boolean;
}) =>
  canSeePay && allowance ? (
    <section aria-label="Leave allowance" className="leave__card">
      <p>
        <strong>{allowance.hrWords || allowance.words}</strong>
      </p>
      <p className="leave__hint">{ALLOWANCE_STATE[allowance.state] || ''}</p>
    </section>
  ) : null;

/** What unpaid leave takes off pay, and what HR has to do by hand. */
export const UnpaidPay = ({ pay }: { pay: NonNullable<LeaveRequest['pay']> }) => (
  <section aria-label="Pay" className="leave__card">
    {pay.takenKobo > 0 && (
      <>
        <p>
          <strong>{`${naira(pay.takenKobo)} comes off their salary.`}</strong>
        </p>
        <ul>
          {pay.months.map(({ month, days, daysInMonth, amountKobo }) => (
            <li key={month}>
              {`${monthLabel(month)}: ${days} of ${daysInMonth} days, ${naira(
                amountKobo,
              )}`}
            </li>
          ))}
        </ul>
        <p className="leave__hint">
          If a payroll for the month had already been started, or a month does
          not pay enough, it comes off the months after.
        </p>
      </>
    )}
    {pay.problem && <p role="alert">{LEAVE_PAY_PROBLEMS[pay.problem]}</p>}
  </section>
);

/** HR cancels leave that is waiting or agreed, and says why (M04-04). */
export const CancelLeaveForm = ({
  requestId,
  onCancelled,
}: {
  requestId: string;
  onCancelled(_request: LeaveRequest): void;
}) => {
  const [reason, setReason] = useState('');
  const [missingReason, setMissingReason] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const cancel = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMissingReason(!reason.trim());
    if (!reason.trim()) return;
    setSaving(true);
    try {
      const cancelled = await $api.leave.cancelRequest(
        requestId,
        reason.trim(),
      );
      toast.success('Leave cancelled');
      onCancelled(cancelled);
    } catch (thrown) {
      // on success the form goes away with the open leave
      setError(thrown);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={cancel} className="flex flex-col gap-2" noValidate>
      <label className="flex flex-col text-sm">
        Reason for cancelling
        <textarea
          value={reason}
          maxLength={500}
          aria-invalid={missingReason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      {missingReason && (
        <p role="alert">Say why you are cancelling this leave.</p>
      )}
      <p className="text__text-sm">
        The employee gets the days back, and sees the reason.
      </p>
      <FormError error={error} title="Leave not cancelled" />
      <div>
        <Button
          label="Cancel this leave"
          type="submit"
          showSpinner={saving}
          disabled={saving}
        />
      </div>
    </form>
  );
};

/** One request for leave, with a way to cancel it (M04-04). */
export const LeaveDetails = ({
  requestId,
  showStatus,
  canCancel,
  onCancelled,
  canSeePay = false,
}: LeaveDetailsProps) => {
  const [request, setRequest] = useState<LeaveRequest | null>(null);
  const [failure, setFailure] = useState<unknown>(null);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setRequest(await $api.leave.getRequest(requestId));
    } catch (thrown) {
      setFailure(thrown);
    }
  }, [requestId]);

  useEffect(() => {
    load();
  }, [load]);

  if (failure) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failure} title="Leave not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!request) return <p role="status">Loading the leave</p>;

  const isOpen = ['pending', 'approved'].includes(request.status);

  return (
    <section
      aria-label="Leave"
      className="approval-details flex flex-col gap-4"
    >
      <dl>
        <dt>Leave</dt>
        <dd>{`${request.policyName}${request.paid ? '' : ' (unpaid)'}`}</dd>
        <dt>Dates</dt>
        <dd>{datesText(request)}</dd>
        <dt>Uses</dt>
        <dd>{daysText(request.days)}</dd>
        {showStatus && (
          <>
            <dt>Status</dt>
            <dd>
              <StatusChip {...LEAVE_STATUSES[request.status]} />
            </dd>
            <dt>{request.onBehalf ? 'Recorded' : 'Asked for'}</dt>
            <dd>{formatDate(request.createdAt)}</dd>
            {request.recordedBy && (
              <>
                <dt>Recorded by</dt>
                <dd>{recordedByText(request.recordedBy)}</dd>
              </>
            )}
          </>
        )}
        {request.note && (
          <>
            <dt>Note</dt>
            <dd>{request.note}</dd>
          </>
        )}
        {showStatus && request.comment && (
          <>
            <dt>Reply</dt>
            <dd>{request.comment}</dd>
          </>
        )}
      </dl>
      <LeaveAllowanceBox
        allowance={request.leaveAllowance}
        canSeePay={canSeePay}
      />
      {request.pay && (request.pay.takenKobo > 0 || request.pay.problem) && (
        <UnpaidPay pay={request.pay} />
      )}
      {canCancel && isOpen && (
        <CancelLeaveForm
          requestId={requestId}
          onCancelled={(cancelled) => {
            setRequest(cancelled);
            onCancelled?.();
          }}
        />
      )}
    </section>
  );
};
