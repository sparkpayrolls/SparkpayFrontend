import classNames from 'classnames';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import {
  ApprovalPerson,
  ApprovalStep,
  LeaveFileView,
  LeaveProgressStep,
  LeaveRequest,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { openInNewTab } from '../HrDocument/hr-document.helpers';
import { FormError } from '../Shared/form-error.component';
import { ChangeDatesForm } from './change-dates-form.component';
import { withPassedOver } from './leave-approval.helpers';
import { CancelLeaveForm, UnpaidPay } from './leave-details.component';
import {
  daysText,
  fileSize,
  initials,
  LEAVE_PHASES,
  longDate,
  longDay,
  phaseOf,
} from './leave-request.helpers';

/** A round badge with someone's initials. */
export const LeaveAvatar = ({ person }: { person?: ApprovalPerson | null }) => (
  <span className="leave-avatar" aria-hidden="true">
    {initials(person)}
  </span>
);

/** "Waiting for you", or the phase, with a dot so it is not colour alone. */
/**
 * The waiting step is the viewer's to decide: the server says so with
 * waitingFor.you (a line manager) or canDecide (HR, or the administrator
 * the step names).
 */
const isYourStep = (request: LeaveRequest) =>
  request.status === 'pending' &&
  (!!request.waitingFor?.you || !!request.canDecide);

export const LeaveProgressWords = ({ request }: { request: LeaveRequest }) => {
  const phase = phaseOf(request);
  const waiting = phase === 'waiting' && request.waitingFor;
  const you = isYourStep(request);
  const tone = waiting
    ? you
      ? 'info'
      : 'warning'
    : LEAVE_PHASES[phase].tone;

  return (
    <span className={`leave-progress is-${tone}`}>
      {waiting
        ? you
          ? 'Waiting for you'
          : request.waitingFor?.text
        : LEAVE_PHASES[phase].label}
    </span>
  );
};

const STEP_DONE = ['done', 'approved'];

const Step = ({
  step,
  index,
  you,
}: {
  step: LeaveProgressStep;
  index: number;
  /** The waiting step is the viewer's to decide */
  you?: boolean;
}) => {
  const label = you && step.status === 'waiting' ? 'Waiting for you' : step.label;
  const when = step.at ? longDate(step.at) : null;
  const under = [step.role, when].filter(Boolean).join(', ');

  return (
    <li
      className={classNames('leave-steps__step', `is-${step.status}`)}
      aria-label={label}
    >
      <span className="leave-steps__mark" aria-hidden="true">
        {STEP_DONE.includes(step.status)
          ? '✓'
          : step.status === 'rejected'
          ? '×'
          : index + 1}
      </span>
      <div>
        <p className="leave-steps__label">{label}</p>
        {under && <p className="leave__hint">{under}</p>}
        {step.hint && <p className="leave__hint">{step.hint}</p>}
        {step.comment && <p className="leave-steps__comment">{step.comment}</p>}
      </div>
    </li>
  );
};

/** "Bola Adeyemi will cover" and, under it, whether they are at work. */
const coverLines = (request: LeaveRequest) => {
  const cover = request.coverView;
  if (!cover) return null;
  const heading = `${personName(cover.person)} will cover`;
  const rest = cover.text.startsWith(heading)
    ? cover.text.slice(heading.length).replace(/^[\s.,]+/, '')
    : cover.text;

  return { heading, rest };
};

type Props = {
  requestId: string;
  /** Employee write: may decide, open documents, remind and cancel */
  canWrite: boolean;
  /** Something changed, so the list is loaded again */
  onChanged?: () => void;
  /** HR sets a stand-in for a manager who is away (M04-11) */
  onSetStandIn?: (_manager: ApprovalPerson) => void;
  /** M04-12: Payroll read; the leave allowance shows only then */
  canSeePay?: boolean;
};

const ALLOWANCE_STATE: Record<string, string> = {
  expected: 'Comes with this leave once it is approved',
  waiting: 'Waiting for a payroll to open',
  posted: 'In pay',
  paid: 'Paid',
};

/** One leave request, to review or only to see (M04-09). */
export const LeaveReview = ({
  requestId,
  canWrite,
  onChanged,
  onSetStandIn,
  canSeePay = false,
}: Props) => {
  const [request, setRequest] = useState<LeaveRequest | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [message, setMessage] = useState('');
  const [needsMessage, setNeedsMessage] = useState(false);
  const [error, setError] = useState<{ error: unknown; title: string }>();
  const [busy, setBusy] = useState<'approve' | 'reject' | 'remind' | null>(
    null,
  );

  // M04-13: the approval keeps the steps passed over, with the reason
  const [approvalSteps, setApprovalSteps] = useState<ApprovalStep[] | null>(
    null,
  );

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

  const approvalId = request?.approvalId;
  // asked again once a decision changes the steps
  const status = request?.status;
  useEffect(() => {
    if (!approvalId) return undefined;
    let current = true;
    // without it the progress shows as the leave view sends it
    Promise.resolve()
      .then(() => $api.approvals.getRequest(approvalId))
      .then((approval) => current && setApprovalSteps(approval.steps || null))
      .catch(() => current && setApprovalSteps(null));

    return () => {
      current = false;
    };
  }, [approvalId, status]);

  if (failure) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failure} title="Leave not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!request) return <p role="status">Loading the leave</p>;

  const firstName = request.employee?.firstname || 'them';
  const document = request.document;
  const canDecide =
    canWrite &&
    !!request.canDecide &&
    request.status === 'pending' &&
    !!request.approvalId;
  const cover = coverLines(request);
  const missing =
    document && document.required && document.status !== 'added';

  const decide = async (
    event: FormEvent,
    decision: 'approve' | 'reject',
  ) => {
    event.preventDefault();
    setError(undefined);
    const comment = message.trim();
    if (decision === 'reject' && !comment) {
      setNeedsMessage(true);
      return;
    }
    setNeedsMessage(false);
    setBusy(decision);
    try {
      const approvalId = request.approvalId as string;
      if (decision === 'approve') {
        await $api.approvals.approve(approvalId, comment || undefined);
        toast.success('Leave approved');
      } else {
        await $api.approvals.reject(approvalId, comment);
        toast.success('Leave not approved');
      }
      setMessage('');
      onChanged?.();
      await load();
    } catch (thrown) {
      setError({
        error: thrown,
        title: decision === 'approve' ? 'Not approved yet' : 'Not sent',
      });
    } finally {
      setBusy(null);
    }
  };

  const remind = async () => {
    setBusy('remind');
    try {
      setRequest(await $api.leave.remindDocument(request.id));
      toast.success(`${firstName} was reminded`);
      onChanged?.();
    } catch (thrown) {
      notifyError(thrown, 'Reminder not sent');
    } finally {
      setBusy(null);
    }
  };

  const open = (file: LeaveFileView) =>
    openInNewTab(
      async () => (await $api.leave.getDocumentLink(request.id, file.id)).url,
    ).catch((thrown) => notifyError(thrown, 'Document not opened'));

  const isOpen = ['pending', 'approved'].includes(request.status);

  return (
    <section aria-label="Leave" className="leave-review">
      <header className="leave-review__who">
        <LeaveAvatar person={request.employee} />
        <div>
          <p className="leave-review__name">{personName(request.employee)}</p>
          {request.employee?.department && (
            <p className="leave__hint">{request.employee.department}</p>
          )}
        </div>
        <LeaveProgressWords request={request} />
      </header>

      {request.managerAway && (
        <div className="hr-notice is-problem" role="status">
          <p>
            {`${personName(request.managerAway.manager)} is away until ${longDay(
              request.managerAway.until,
            )} and has no stand-in, so this request is waiting.`}
          </p>
          {canWrite && onSetStandIn && (
            <Button
              label="Set a stand-in"
              onClick={() =>
                onSetStandIn(
                  (request.managerAway as NonNullable<
                    LeaveRequest['managerAway']
                  >).manager,
                )
              }
            />
          )}
        </div>
      )}

      <dl className="leave-review__facts">
        <div>
          <dt>Leave</dt>
          <dd>{`${request.policyName}${request.paid ? '' : ' (unpaid)'}`}</dd>
        </div>
        <div>
          <dt>Length</dt>
          <dd>{request.lengthText || daysText(request.days)}</dd>
        </div>
        <div>
          <dt>First day off</dt>
          <dd>
            {`${longDay(request.from)}${
              request.startsMidday ? ', afternoon' : ''
            }`}
          </dd>
        </div>
        <div>
          <dt>{request.backOn ? 'Back at work' : 'Last day off'}</dt>
          <dd>
            {request.backOn
              ? `${longDay(request.backOn)}${
                  request.backMidday ? ', afternoon' : ''
                }`
              : longDay(request.to)}
          </dd>
        </div>
      </dl>

      {request.leftAfter && (
        <div className="leave-review__fact">
          <p className="leave-review__heading">{request.leftAfter.text}</p>
          {request.allowance && (
            <p className="leave__hint">{request.allowance.text}</p>
          )}
        </div>
      )}

      {cover && (
        <div className="leave-review__fact">
          <p className="leave-review__heading">{cover.heading}</p>
          {cover.rest && <p className="leave__hint">{cover.rest}</p>}
        </div>
      )}

      {request.othersAwayText && (
        <div className="leave-review__fact">
          <p className="leave-review__heading">{request.othersAwayText}</p>
          {request.othersAway?.map((other) => (
            <p
              key={`${other.person.id} ${other.from}`}
              className="leave__hint"
            >
              {other.text}
            </p>
          ))}
        </div>
      )}

      {request.note && (
        <div className="leave-review__fact">
          <p className="leave-review__heading">{`Note from ${firstName}`}</p>
          <p>{request.note}</p>
        </div>
      )}

      {document && (document.count > 0 || document.required || document.later) && (
        <div className="leave-review__fact" aria-label="Supporting document">
          <p className="leave-review__heading">Supporting document</p>
          {document.files?.map((file) => (
            <div key={file.id} className="leave-file">
              <div>
                <p className="leave-file__name">{file.filename}</p>
                <p className="leave__hint">{fileSize(file.size)}</p>
              </div>
              {file.canOpen && canWrite && (
                <button
                  type="button"
                  className="onboarding-link"
                  aria-label={`Open ${file.filename}`}
                  onClick={() => open(file)}
                >
                  Open
                </button>
              )}
            </div>
          ))}
          {document.files === null && document.count > 0 && (
            <p>{document.words.statusText}</p>
          )}
          {missing && (
            <div
              className={classNames('leave-due', {
                'is-late': document.status === 'late',
              })}
            >
              <div>
                <p className="leave-due__status">{document.words.statusText}</p>
                {document.words.dueText && <p>{document.words.dueText}</p>}
              </div>
              {canWrite && document.canRemind && (
                <Button
                  label={`Remind ${firstName}`}
                  showSpinner={busy === 'remind'}
                  disabled={!!busy}
                  onClick={remind}
                />
              )}
            </div>
          )}
          {missing && document.remindedOn && !document.canRemind && (
            <p className="leave__hint">
              {`Reminded on ${longDay(document.remindedOn)}. You can remind again tomorrow.`}
            </p>
          )}
          {missing && document.words.approveHint && (
            <p className="leave__hint">{document.words.approveHint}</p>
          )}
        </div>
      )}

      {request.comment && request.status !== 'pending' && (
        <div className="leave-review__fact">
          <p className="leave-review__heading">
            {request.status === 'cancelled' ? 'Why it was cancelled' : 'Reply'}
          </p>
          <p>{request.comment}</p>
        </div>
      )}

      {canSeePay && request.leaveAllowance && (
        <section aria-label="Leave allowance" className="leave__card">
          <p>
            <strong>{request.leaveAllowance.words}</strong>
          </p>
          <p className="leave__hint">
            {ALLOWANCE_STATE[request.leaveAllowance.state] || ''}
          </p>
        </section>
      )}

      {request.pay && (request.pay.takenKobo > 0 || request.pay.problem) && (
        <UnpaidPay pay={request.pay} />
      )}

      {!!request.progress?.length && (
        <div className="leave-review__fact">
          <p className="leave-review__heading">Progress</p>
          <ol className="leave-steps">
            {withPassedOver(request.progress, approvalSteps).map((step, index) => (
              <Step
                key={`${step.kind} ${index}`}
                step={step}
                index={index}
                you={isYourStep(request)}
              />
            ))}
          </ol>
        </div>
      )}

      {canDecide && (
        <form
          className="leave-review__decide"
          onSubmit={(event) => decide(event, 'approve')}
          noValidate
        >
          <label className="leave__field">
            {`Message to ${firstName} (needed if you say no)`}
            <textarea
              value={message}
              maxLength={500}
              rows={3}
              aria-invalid={needsMessage}
              onChange={(event) => {
                setMessage(event.target.value);
                setNeedsMessage(false);
              }}
            />
          </label>
          {needsMessage && (
            <p className="text__danger" role="alert">
              {`Write a message to ${firstName} to say why.`}
            </p>
          )}
          <FormError error={error?.error} title={error?.title || ''} />
          <div className="leave-review__buttons">
            <Button
              label="Do not approve"
              danger
              showSpinner={busy === 'reject'}
              disabled={!!busy}
              onClick={(event: FormEvent) => decide(event, 'reject')}
            />
            <Button
              label="Approve"
              type="submit"
              primary
              showSpinner={busy === 'approve'}
              disabled={!!busy}
            />
          </div>
        </form>
      )}

      {canWrite && isOpen && request.canChangeDates !== false && (
        <ChangeDatesForm
          key={`${request.from} ${request.to}`}
          request={request}
          onChanged={(changed) => {
            setRequest({ ...request, ...changed });
            toast.success('Dates changed');
            onChanged?.();
            load();
          }}
        />
      )}

      {canWrite && isOpen && !canDecide && (
        <CancelLeaveForm
          requestId={request.id}
          onCancelled={(cancelled) => {
            setRequest({ ...request, ...cancelled });
            onChanged?.();
          }}
        />
      )}
    </section>
  );
};
