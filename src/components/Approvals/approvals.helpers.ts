import moment from 'moment';
import {
  ApprovalPerson,
  ApprovalStatus,
  ApprovalStep,
  ApprovalStepKind,
  ApprovalType,
} from 'src/api/types';

export const APPROVAL_TYPE_OPTIONS: { value: ApprovalType; label: string }[] =
  [
    { value: 'leave', label: 'Leave' },
    { value: 'claim', label: 'Claim' },
    { value: 'profile_change', label: 'Profile change' },
    { value: 'bank_change', label: 'Bank change' },
    { value: 'shift_swap', label: 'Shift swap' },
    { value: 'timesheet', label: 'Timesheet' },
    { value: 'advance', label: 'Salary advance' },
    { value: 'staff_loan', label: 'Staff loan' },
  ];

export const APPROVAL_STATUS_OPTIONS: {
  value: ApprovalStatus;
  label: string;
}[] = [
  { value: 'pending', label: 'Waiting' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Declined' },
  { value: 'cancelled', label: 'Cancelled' },
];

export const approvalTypeLabel = (type: string) =>
  APPROVAL_TYPE_OPTIONS.find((option) => option.value === type)?.label ??
  type;

export const approvalStatusLabel = (status: string) =>
  APPROVAL_STATUS_OPTIONS.find((option) => option.value === status)?.label ??
  status;

const STEP_KIND_LABELS: Record<ApprovalStepKind, string> = {
  manager: 'Line manager',
  hr: 'HR',
  administrator: 'Named approver',
};

export const stepKindLabel = (kind: string) =>
  STEP_KIND_LABELS[kind as ApprovalStepKind] ?? kind;

const STEP_STATUS_LABELS: Record<ApprovalStep['status'], string> = {
  pending: 'Waiting',
  approved: 'Approved',
  rejected: 'Declined',
  skipped: 'Skipped',
  cancelled: 'Not needed',
};

export const stepStatusLabel = (status: string) =>
  STEP_STATUS_LABELS[status as ApprovalStep['status']] ?? status;

/** Notes whose words do not depend on where the step is. */
const NOTE_LABELS: Record<string, string> = {
  named_approver_missing:
    'The named approver is no longer an administrator, so this went to HR.',
  named_approver_is_requester:
    'The named approver is the person asking, so this went to HR.',
  no_other_hr_admin:
    'No other HR admin could take this step, so it was skipped.',
};

/** A manager passed over, for each reason, about "who" (M04-13). */
const PASSED_OVER: Record<string, (_who: string) => string> = {
  no_line_manager: (who) =>
    who === 'The line manager'
      ? 'No line manager is set'
      : 'No manager is set further up',
  manager_left: (who) => `${who} has left`,
  manager_deactivated: (who) => `${who} is deactivated`,
  manager_is_requester: (who) => `${who} is the person asking`,
  manager_already_asked: (who) => `${who} already has a step in this request`,
};

/** Where a passed-over step sent the request: the next step that is asked. */
const movedOn = (steps: ApprovalStep[], index: number) => {
  // a step HR closed was still asked
  const next = steps
    .slice(index + 1)
    .find((one) => one.status !== 'skipped' || one.note === 'decided_by_hr');
  if (!next) return '.';
  if (next.kind === 'manager') return ', so the next manager up was asked.';
  if (next.kind === 'hr') return ', so this went to HR.';

  return ', so this went to the named approver.';
};

/**
 * Why a step was passed over or closed, in words. With the steps, the words
 * say which manager it was and where the request went next; without them,
 * a step is read as the line manager's, followed by HR.
 */
export const stepNoteLabel = (
  note: string | null,
  steps?: ApprovalStep[],
  index = 0,
) => {
  if (!note) return '';
  if (NOTE_LABELS[note]) return NOTE_LABELS[note];
  const first = !steps?.slice(0, index).some((one) => one.kind === 'manager');
  if (note === 'decided_by_hr') {
    return first
      ? 'HR decided this before the line manager did.'
      : 'HR decided this before this manager did.';
  }
  const reason = PASSED_OVER[note];
  if (!reason) return '';

  return `${reason(first ? 'The line manager' : 'The next manager up')}${
    steps ? movedOn(steps, index) : ', so this went to HR.'
  }`;
};

/**
 * "Line manager", then "Manager 2 of 3" and "Manager 3 of 3" when leave goes
 * to more than one manager (M04-13). Counted as the server counts: the
 * manager steps that name someone.
 */
export const stepRoleLabel = (steps: ApprovalStep[], index: number) => {
  const step = steps[index];
  if (step.kind !== 'manager') return stepKindLabel(step.kind);
  const named = steps
    .map((one, at) => (one.kind === 'manager' && one.approver ? at : -1))
    .filter((at) => at >= 0);
  const level = named.indexOf(index);
  // passed over with no one named: which slot it was
  if (level < 0) {
    return steps.slice(0, index).some((one) => one.kind === 'manager')
      ? 'Manager further up'
      : 'Line manager';
  }
  if (named.length < 2 || level === 0) return 'Line manager';

  return `Manager ${level + 1} of ${named.length}`;
};

export const personName = (person?: ApprovalPerson | null) =>
  [person?.firstname, person?.lastname].filter(Boolean).join(' ') || '-';

/**
 * "Approved by Bola Adeyemi for Kunle Ojo" when a stand-in decided for the
 * line manager (M04-11); otherwise the status with who, as before.
 */
export const stepDecision = (step: ApprovalStep) => {
  if (step.status === 'skipped') {
    // closed by HR: the manager it was waiting on keeps their name
    const word = step.note === 'decided_by_hr' ? 'Not needed' : 'Passed over';

    return step.approver ? `${word} (${personName(step.approver)})` : word;
  }
  const forPerson = step.decidedBy?.forPerson;
  if (step.decidedBy && forPerson) {
    return `${stepStatusLabel(step.status)} by ${personName(
      step.decidedBy,
    )} for ${personName(forPerson)}`;
  }

  return `${stepStatusLabel(step.status)} (${stepWho(step)})`;
};

/** Who a step waits on or was decided by, in words. */
export const stepWho = (step: ApprovalStep) => {
  if (step.decidedBy) return personName(step.decidedBy);
  if (step.approver) return personName(step.approver);
  if (step.kind === 'hr') return 'Any HR admin';

  return '-';
};

export const formatDate = (date: string | null) =>
  date ? moment(date).format('D MMM YYYY, h:mm a') : '';
