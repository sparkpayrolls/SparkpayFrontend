import { StatusChip } from '@/components/StatusChip/status-chip.component';
import Link from 'next/link';
import { Dispatch, FormEvent, useState } from 'react';
import { $api } from 'src/api';
import { ApprovalRequest } from 'src/api/types';
import { ClaimDetails } from '../Claims/claim-details.component';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { LeaveDetails } from '../Leave/leave-details.component';
import { TimesheetDetails } from '../TimeTracking/timesheet-details.component';
import { BankChangeDetails } from './bank-change-details.component';
import { ProfileChangeDetails } from './profile-change-details.component';
import {
  approvalStatusLabel,
  approvalTypeLabel,
  formatDate,
  personName,
  stepNoteLabel,
  stepDecision,
  stepRoleLabel,
} from './approvals.helpers';

/** Amounts are only on the loan, for people who can see payroll. */
const LoanLink = ({ id }: { id: string }) => {
  const administrator = useAppSelector((state) => state.administrator);
  if (!Util.canActivate([['Payroll', 'read']], administrator)) {
    return <p>Someone who can see payroll must check the loan amounts.</p>;
  }

  return (
    <Link href={`/staff-loans/${id}`}>
      <a className="onboarding-link">Open the loan</a>
    </Link>
  );
};

/**
 * One request in the Approvals drawer: its steps, and approve or decline
 * (with a required reason) for an admin who can change staff records.
 * A request goes to the line manager (for leave, up to three managers),
 * then HR. HR deciding while it waits on a manager is an override: it
 * counts as the HR step and closes the manager steps still waiting.
 */
export const ApprovalDetails = ({
  request,
  canDecide,
  onDecided,
}: {
  request: ApprovalRequest;
  canDecide: boolean;
  onDecided: Dispatch<ApprovalRequest>;
}) => {
  const [comment, setComment] = useState('');
  const [declining, setDeclining] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [missingReason, setMissingReason] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = request.status === 'pending';
  const administrator = useAppSelector((state) => state.administrator);
  // M04-12: the leave allowance is pay
  const canSeePay = Util.canActivate([['Payroll', 'read']], administrator);

  const decide = async (decision: 'approve' | 'reject') => {
    setError(null);
    setSaving(true);
    try {
      const saved =
        decision === 'approve'
          ? await $api.approvals.approve(request.id, comment.trim())
          : await $api.approvals.reject(request.id, comment.trim());
      setComment('');
      setDeclining(false);
      onDecided(saved);
    } catch (failure) {
      setError(failure);
    } finally {
      setSaving(false);
    }
  };

  const onDecline = (event: FormEvent) => {
    event.preventDefault();
    if (!comment.trim()) {
      setMissingReason(true);
      return;
    }
    setMissingReason(false);
    decide('reject');
  };

  return (
    <div className="approval-details flex flex-col gap-4">
      <dl>
        <dt>Employee</dt>
        <dd>{personName(request.employee)}</dd>
        <dt>Type</dt>
        <dd>{approvalTypeLabel(request.type)}</dd>
        <dt>Status</dt>
        <dd>
          <StatusChip
            status={request.status}
            label={approvalStatusLabel(request.status)}
          />
        </dd>
        <dt>Requested</dt>
        <dd>{formatDate(request.createdAt)}</dd>
      </dl>
      {request.type === 'timesheet' &&
        // sent back or taken back: the employee may be changing it
        ['pending', 'approved'].includes(request.status) && (
          <TimesheetDetails timesheetId={request.subjectId} />
        )}
      {request.type === 'bank_change' && (
        // a decision changes it, so it is loaded again
        <BankChangeDetails
          key={request.status}
          changeId={request.subjectId}
          canStop={canDecide}
        />
      )}
      {request.type === 'profile_change' && (
        // asked again once decided: only the masked values are left then
        <ProfileChangeDetails
          key={request.status}
          changeId={request.subjectId}
        />
      )}
      {request.type === 'claim' && <ClaimDetails claimId={request.subjectId} />}
      {request.type === 'staff_loan' && <LoanLink id={request.subjectId} />}
      {request.type === 'leave' && (
        <LeaveDetails
          requestId={request.subjectId}
          key={request.status}
          canSeePay={canSeePay}
        />
      )}
      <ol aria-label="Steps">
        {request.steps.map((step, index) => {
          const note = stepNoteLabel(step.note, request.steps, index);

          return (
            <li key={index}>
              <p>
                <strong>{stepRoleLabel(request.steps, index)}</strong>:{' '}
                {stepDecision(step)}
              </p>
              {step.decidedAt && <p>{formatDate(step.decidedAt)}</p>}
              {step.comment && <p>&ldquo;{step.comment}&rdquo;</p>}
              {note && <p>{note}</p>}
            </li>
          );
        })}
      </ol>
      {pending && canDecide && request.waitingOn === 'manager' && (
        <p>
          This is waiting on a manager. Deciding now overrides the manager
          steps still waiting: your decision counts as the HR step, and no
          manager is asked after it.
        </p>
      )}
      {pending && canDecide && (
        <form onSubmit={onDecline} className="flex flex-col gap-2">
          <label className="flex flex-col text-sm">
            {declining ? 'Reason for declining' : 'Comment (optional)'}
            <textarea
              value={comment}
              maxLength={500}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          {missingReason && (
            <p role="alert">Say why you are declining this request.</p>
          )}
          <FormError
            error={error}
            title={declining ? 'Request not declined' : 'Request not approved'}
          />
          <div className="flex gap-2">
            <Button
              primary
              label="Approve"
              showSpinner={saving && !declining}
              disabled={saving}
              onClick={() => {
                setDeclining(false);
                decide('approve');
              }}
            />
            <Button
              label="Decline"
              type="submit"
              showSpinner={saving && declining}
              disabled={saving}
              onClick={() => setDeclining(true)}
            />
          </div>
        </form>
      )}
    </div>
  );
};
