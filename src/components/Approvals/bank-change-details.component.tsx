import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { BankChange, MaskedAccount } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { formatDate } from './approvals.helpers';

const accountWords = ({ bank, ending }: MaskedAccount) =>
  `${bank ?? 'Bank not known'}, ending in ${ending ?? '----'}`;

const standing = ({
  status,
  appliesAt,
  closedAt,
  reason,
  employeeTold,
}: BankChange) => {
  switch (status) {
    case 'approved':
      if (!employeeTold) {
        return 'Approved, but we could not email the employee yet. Call them to check that they asked for this. Pay stays with the old account until 24 hours after an email goes out.';
      }
      return `Approved. Pay moves to the new account after ${formatDate(
        appliesAt,
      )}, and goes to the old one until then.`;
    case 'applied':
      return `Pay has gone to the new account since ${formatDate(closedAt)}.`;
    case 'cancelled':
      return `Cancelled. Pay stays with the old account.${
        reason ? ` Reason: ${reason}` : ''
      }`;
    case 'rejected':
      return 'Declined. Pay stays with the old account.';
    default:
      return 'If you approve this, pay moves to the new account 24 hours later. Before you do, ask the employee in person or by phone that they sent it.';
  }
};

/**
 * What an employee wants to change about their salary account (M01-06), and
 * the way to stop it during the 24 hours after approval.
 */
export const BankChangeDetails = ({
  changeId,
  canStop,
}: {
  changeId: string;
  canStop: boolean;
}) => {
  const [change, setChange] = useState<BankChange | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [reason, setReason] = useState('');
  const [missingReason, setMissingReason] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setChange(await $api.approvals.getBankChange(changeId));
    } catch (thrown) {
      setFailure(thrown);
    }
  }, [changeId]);

  useEffect(() => {
    load();
  }, [load]);

  const stop = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMissingReason(!reason.trim());
    if (!reason.trim()) return;
    setSaving(true);
    try {
      setChange(await $api.approvals.stopBankChange(changeId, reason.trim()));
      toast.success('Change stopped');
    } catch (thrown) {
      setError(thrown);
    } finally {
      setSaving(false);
    }
  };

  if (!change) {
    return (
      <div>
        <FormError error={failure} title="Accounts not loaded" />
        {failure ? (
          <Button label="Try again" onClick={load} />
        ) : (
          <p role="status">Loading the accounts</p>
        )}
      </div>
    );
  }

  return (
    <section aria-label="Bank change">
      <dl>
        <dt>Old account</dt>
        <dd>{accountWords(change.from)}</dd>
        <dt>New account</dt>
        <dd>{accountWords(change.to)}</dd>
        <dt>Name the bank has for it</dt>
        <dd>{change.accountName ?? 'Not known'}</dd>
      </dl>
      {change.nameChangedAt && (
        <p role="note" className="text__danger">
          Their name on SparkPay was changed on{' '}
          {formatDate(change.nameChangedAt)}. Check that the account is really
          theirs.
        </p>
      )}
      <p>{standing(change)}</p>
      {canStop && change.status === 'approved' && (
        <form onSubmit={stop} className="onboarding-fields">
          <label className="ask-hr__field">
            Why should this change be stopped?
            <textarea
              className="hr-text"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          {missingReason && (
            <p role="alert" className="text__danger">
              Say why. The employee will see this.
            </p>
          )}
          <FormError error={error} title="Change not stopped" />
          <Button label="Stop this change" type="submit" disabled={saving} />
        </form>
      )}
    </section>
  );
};
