import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LeaveRequest } from 'src/api/types';
import { formatDate } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { datesText, daysText, LEAVE_STATUSES } from './leave-request.helpers';

interface LeaveDetailsProps {
  requestId: string;
  /** outside an approval, which shows its own */
  showStatus?: boolean;
  canCancel?: boolean;
  onCancelled?: () => void;
}

/** One request for leave, with a way to cancel it (M04-04). */
export const LeaveDetails = ({
  requestId,
  showStatus,
  canCancel,
  onCancelled,
}: LeaveDetailsProps) => {
  const [request, setRequest] = useState<LeaveRequest | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [reason, setReason] = useState('');
  const [missingReason, setMissingReason] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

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

  const cancel = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMissingReason(!reason.trim());
    if (!reason.trim()) return;
    setSaving(true);
    try {
      setRequest(await $api.leave.cancelRequest(requestId, reason.trim()));
      toast.success('Leave cancelled');
      onCancelled?.();
    } catch (thrown) {
      setError(thrown);
    } finally {
      setSaving(false);
    }
  };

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
      {canCancel && isOpen && (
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
      )}
    </section>
  );
};
