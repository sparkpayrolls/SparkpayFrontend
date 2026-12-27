import moment from 'moment';
import {
  Exit,
  ExitOwnerInput,
  ExitPerson,
  ExitReason,
  ExitTask,
  ExitTaskKind,
  ExitTemplate,
  ExitTemplateInput,
} from 'src/api/types';

export const EXIT_TABS = [
  { key: 'people', label: 'People leaving', href: '/employees/exits' },
  { key: 'overview', label: 'Overview', href: '/employees/exits/overview' },
  { key: 'templates', label: 'Templates', href: '/employees/exits/templates' },
];

export const REASONS: { value: ExitReason; label: string }[] = [
  { value: 'resignation', label: 'They resigned' },
  { value: 'termination', label: 'We ended their employment' },
  { value: 'end_of_contract', label: 'Their contract ended' },
  { value: 'other', label: 'Other' },
];

export const reasonLabel = (reason: ExitReason) =>
  REASONS.find(({ value }) => value === reason)?.label ?? '';

/** One box picks the owner: 'leaver', 'manager' or an administrator's ID. */
export const toOwner = (value: string): ExitOwnerInput =>
  value === 'leaver' || value === 'manager'
    ? { owner: value }
    : { owner: 'administrator', administratorId: value };

/** One step while HR is typing: days are text, and before or after apart. */
export type ExitStepDraft = {
  key: string;
  kind: ExitTaskKind;
  /** HH:MM, used for access only */
  time: string;
  title: string;
  note: string;
  days: string;
  when: 'before' | 'after';
  /** see toOwner; empty until someone is chosen */
  owner: string;
};
export type ExitDraft = { name: string; steps: ExitStepDraft[] };

let lastKey = 0;
export const newStep = (step: Partial<ExitStepDraft> = {}): ExitStepDraft => {
  lastKey += 1;

  return {
    key: `exit-step-${lastKey}`,
    kind: 'step',
    time: '17:00',
    title: '',
    note: '',
    days: '0',
    when: 'before',
    owner: '',
    ...step,
  };
};

/** Steps most companies need, to change or remove. */
export const starterDraft = (): ExitDraft => ({
  name: '',
  steps: [
    newStep({ title: 'Write handover notes', days: '5', owner: 'leaver' }),
    newStep({
      title: 'Agree who takes over their work',
      days: '5',
      owner: 'manager',
    }),
    newStep({ title: 'Check the handover is complete', owner: 'manager' }),
    newStep({ title: 'Take back laptop, ID card and keys' }),
    newStep({ title: 'Check loans and money owed' }),
    newStep({ kind: 'access', title: 'Work email' }),
    newStep({ kind: 'access', title: 'Apps and shared files' }),
    newStep({ kind: 'access', title: 'Shared passwords' }),
    newStep({ kind: 'access', title: 'Building pass' }),
  ],
});

/** A named person who has lost access is left empty, to be chosen again. */
export const toDraft = (
  template: ExitTemplate,
  people: ExitPerson[],
): ExitDraft => ({
  name: template.name,
  steps: template.tasks.map((task) =>
    newStep({
      kind: task.kind,
      time: task.dueTime || '17:00',
      title: task.title,
      note: task.note || '',
      days: String(Math.abs(task.dueDays)),
      when: task.dueDays > 0 ? 'after' : 'before',
      owner:
        task.owner === 'administrator'
          ? people.find(({ id }) => id === task.administrator)?.id || ''
          : task.owner,
    }),
  ),
});

export const toInput = (draft: ExitDraft): ExitTemplateInput => ({
  name: draft.name.trim(),
  tasks: draft.steps.map((step) => ({
    kind: step.kind,
    dueTime: step.kind === 'access' ? step.time : undefined,
    title: step.title.trim(),
    note: step.note.trim() || undefined,
    // "0 days before" must not become minus zero
    dueDays:
      step.when === 'before' && Number(step.days)
        ? -Number(step.days)
        : Number(step.days),
    ...toOwner(step.owner),
  })),
});

const LONGEST = { before: 180, after: 90 };

/** What to fix, by step key; `name` and `steps` are for the whole form. */
export const checkDraft = (draft: ExitDraft): Record<string, string> => {
  const problems: Record<string, string> = {};
  if (!draft.name.trim()) problems.name = 'Enter a name.';
  if (!draft.steps.length) problems.steps = 'Add at least one step.';
  draft.steps.forEach(({ key, kind, title, owner, days, when, time }) => {
    if (!title.trim()) {
      problems[key] =
        kind === 'access'
          ? 'Enter the account or pass.'
          : 'Enter what needs to be done.';
    } else if (!owner) {
      problems[key] = 'Choose who confirms this step.';
    } else if (!/^\d+$/.test(days) || Number(days) > LONGEST[when]) {
      problems[key] = `Enter a number of days from 0 to ${LONGEST[when]}.`;
    } else if (kind === 'access' && !time) {
      problems[key] = 'Choose a time.';
    }
  });

  return problems;
};

/** How many of these are done, for the bar beside a title. */
export const countDone = (tasks: ExitTask[]) => ({
  done: tasks.filter(({ state }) => state === 'done').length,
  total: tasks.length,
});

/** "January 1, 2027", with ", 5:00 pm" when there is a time. */
export const dueWords = ({ dueDate, dueTime }: ExitTask) =>
  moment(`${dueDate}T${dueTime || '00:00'}`).format(
    dueTime ? 'MMMM D, YYYY, h:mm a' : 'MMMM D, YYYY',
  );

/** Leavers can read for 12 months; the server decides (M07-11). */
export const accessEndsOn = (lastDay: string) =>
  moment(lastDay).add(1, 'year').format('YYYY-MM-DD');

export const doneWords = (doneAt: string) =>
  moment(doneAt).format('MMMM D, YYYY, h:mm a');

export const exitChip = ({
  done,
  total,
  overdue,
}: Exit['progress']): {
  status: 'completed' | 'failed' | 'pending';
  label: string;
} => {
  if (done === total) return { status: 'completed', label: 'Complete' };

  return overdue
    ? { status: 'failed', label: `${overdue} late` }
    : { status: 'pending', label: 'In progress' };
};

export const TASK_CHIP = {
  waiting: { status: 'pending', label: 'Waiting' },
  overdue: { status: 'failed', label: 'Late' },
  done: { status: 'completed', label: 'Done' },
} as const;
