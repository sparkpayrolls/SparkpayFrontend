import {
  Exit,
  ExitOwnerInput,
  ExitPerson,
  ExitReason,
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
  draft.steps.forEach(({ key, title, owner, days, when }) => {
    if (!title.trim()) {
      problems[key] = 'Enter what needs to be done.';
    } else if (!owner) {
      problems[key] = 'Choose who confirms this step.';
    } else if (!/^\d+$/.test(days) || Number(days) > LONGEST[when]) {
      problems[key] = `Enter a number of days from 0 to ${LONGEST[when]}.`;
    }
  });

  return problems;
};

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
