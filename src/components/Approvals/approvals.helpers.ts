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

const NOTE_LABELS: Record<string, string> = {
  no_line_manager: 'No line manager is set, so this went to HR.',
  manager_left: 'The line manager has left, so this went to HR.',
  manager_deactivated:
    'The line manager is deactivated, so this went to HR.',
  manager_is_requester:
    'The line manager is the person asking, so this went to HR.',
  named_approver_missing:
    'The named approver is no longer an administrator, so this went to HR.',
  named_approver_is_requester:
    'The named approver is the person asking, so this went to HR.',
  decided_by_hr: 'HR decided this before the line manager did.',
  no_other_hr_admin:
    'No other HR admin could take this step, so it was skipped.',
};

export const stepNoteLabel = (note: string | null) =>
  note ? NOTE_LABELS[note] ?? '' : '';

export const personName = (person?: ApprovalPerson | null) =>
  [person?.firstname, person?.lastname].filter(Boolean).join(' ') || '-';

/**
 * "Approved by Bola Adeyemi for Kunle Ojo" when a stand-in decided for the
 * line manager (M04-11); otherwise the status with who, as before.
 */
export const stepDecision = (step: ApprovalStep) => {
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
