import {
  ApprovalStep,
  LeaveManagerLevels,
  LeaveProgressStep,
  LeaveSecondStep,
} from 'src/api/types';
import {
  personName,
  stepNoteLabel,
  stepRoleLabel,
} from '../Approvals/approvals.helpers';

/** The Dropdown keeps strings; the server keeps numbers. */
export type ManagerLevelChoice = '1' | '2' | '3';

export const MANAGER_LEVEL_OPTIONS: {
  value: ManagerLevelChoice;
  label: string;
}[] = [
  { value: '1', label: '1 manager: the line manager' },
  { value: '2', label: '2 managers: the line manager, then theirs' },
  { value: '3', label: '3 managers: one more level up' },
];

export const toLevels = (choice: ManagerLevelChoice) =>
  Number(choice) as LeaveManagerLevels;

/** The Dropdown needs a string for "none". */
export type SecondStepChoice = 'none' | 'hr' | 'administrator';

export const SECOND_STEP_OPTIONS: { value: SecondStepChoice; label: string }[] =
  [
    { value: 'none', label: 'No step after HR' },
    { value: 'hr', label: 'A second HR admin' },
    { value: 'administrator', label: 'An administrator you choose' },
  ];

export const toChoice = (step: LeaveSecondStep): SecondStepChoice =>
  step || 'none';

export const fromChoice = (choice: SecondStepChoice): LeaveSecondStep =>
  choice === 'none' ? null : choice;

/**
 * "Goes to the line manager, then their manager, then HR": the route a new
 * request takes with these settings, in words.
 */
export const routeWords = (
  managerLevels: LeaveManagerLevels,
  secondStep: LeaveSecondStep,
  administratorName?: string,
) => {
  const managers = [
    'the line manager',
    'their manager',
    'the manager above them',
  ].slice(0, managerLevels);
  const after =
    secondStep === 'hr'
      ? ['a second HR admin']
      : secondStep === 'administrator'
      ? [administratorName || 'the administrator you choose']
      : [];
  const stops = [...managers, 'HR', ...after];

  return `New leave requests go to ${stops
    .slice(0, -1)
    .join(', then ')}, then ${stops[stops.length - 1]}.`;
};

const passedOverStep = (
  steps: ApprovalStep[],
  index: number,
): LeaveProgressStep => {
  const step = steps[index];
  const closed = step.note === 'decided_by_hr';

  return {
    kind: step.kind,
    status: 'skipped',
    label: closed
      ? step.approver
        ? `${personName(step.approver)} did not need to decide`
        : 'Not needed'
      : step.approver
      ? `${personName(step.approver)} was passed over`
      : 'Passed over',
    role: stepRoleLabel(steps, index),
    hint: stepNoteLabel(step.note, steps, index) || null,
    at: null,
    person: step.approver,
    forPerson: null,
    comment: null,
  };
};

/**
 * The request's progress with every step in it (M04-13): the steps passed
 * over, and those HR closed by deciding first, go back where they were,
 * with the reason. The leave view leaves them out; the approval keeps them.
 */
export const withPassedOver = (
  sent: LeaveProgressStep[],
  steps: ApprovalStep[] | null | undefined,
): LeaveProgressStep[] => {
  if (!steps?.some((step) => step.status === 'skipped')) return sent;
  // Newer servers send the passed-over steps too, without the role and
  // reason this screen gives them: take them out and weave in our own.
  const progress = sent.filter((step) => step.status !== 'skipped');

  const first = progress.filter((step) => step.kind === 'sent');
  const last = progress.filter((step) => step.kind === 'outcome');
  const middle = progress.filter(
    (step) => step.kind !== 'sent' && step.kind !== 'outcome',
  );
  const asked = steps.filter((step) => step.status !== 'skipped');

  if (asked.length !== middle.length) {
    // not the same steps: keep the progress, and add the reasons at its end
    const extra = steps
      .map((step, index) =>
        step.status === 'skipped' ? passedOverStep(steps, index) : null,
      )
      .filter(Boolean) as LeaveProgressStep[];

    return [...first, ...middle, ...extra, ...last];
  }

  let next = 0;
  const woven = steps.map((step, index) =>
    step.status === 'skipped' ? passedOverStep(steps, index) : middle[next++],
  );

  return [...first, ...woven, ...last];
};
