import moment from 'moment';
import {
  OnboardingFirstDay,
  OnboardingOwner,
  OnboardingTask,
  OnboardingTaskKind,
  OnboardingTemplate,
  OnboardingTemplateInput,
} from 'src/api/types';

export const KINDS: {
  value: OnboardingTaskKind;
  label: string;
  /** needs the Documents module */
  documents: boolean;
}[] = [
  { value: 'todo', label: 'To-do', documents: false },
  { value: 'bank', label: 'Add bank details', documents: false },
  {
    value: 'ids',
    label: 'Add tax and pension numbers (optional)',
    documents: false,
  },
  { value: 'upload', label: 'Upload a document', documents: true },
  { value: 'sign', label: 'Sign a letter', documents: true },
  { value: 'read', label: 'Read a policy', documents: true },
];

export const kindLabel = (kind: OnboardingTaskKind) =>
  KINDS.find(({ value }) => value === kind)?.label ?? '';

/** One step while HR is typing: days are text, and before or after apart. */
export type StepDraft = {
  key: string;
  kind: OnboardingTaskKind;
  title: string;
  note: string;
  days: string;
  when: 'before' | 'after';
  owner: OnboardingOwner;
  source: string;
};
export type FirstDayDraft = Record<keyof OnboardingFirstDay, string>;
export type TemplateDraft = {
  name: string;
  steps: StepDraft[];
  firstDay: FirstDayDraft;
};

let lastKey = 0;
export const newStep = (step: Partial<StepDraft> = {}): StepDraft => {
  lastKey += 1;

  return {
    key: `step-${lastKey}`,
    kind: 'todo',
    title: '',
    note: '',
    days: '0',
    when: 'after',
    owner: 'employee',
    source: '',
    ...step,
  };
};

export const toFirstDayDraft = (
  firstDay?: OnboardingFirstDay,
): FirstDayDraft => ({
  place: firstDay?.place || '',
  time: firstDay?.time || '',
  askFor: firstDay?.askFor || '',
  bring: firstDay?.bring || '',
});

/** Steps most companies need, to change or remove. */
export const starterDraft = (hasDocuments: boolean): TemplateDraft => ({
  name: '',
  steps: [
    newStep({
      kind: 'bank',
      title: 'Add your salary account',
      days: '5',
      when: 'before',
    }),
    newStep({
      kind: 'ids',
      title: 'Add your tax and pension numbers',
      days: '5',
      when: 'before',
    }),
    ...(hasDocuments
      ? [
          newStep({
            kind: 'upload',
            title: 'Guarantor form',
            days: '3',
            when: 'before',
          }),
          newStep({
            kind: 'upload',
            title: 'Means of identification',
            days: '3',
            when: 'before',
          }),
        ]
      : []),
    newStep({
      title: 'Prepare laptop and work email',
      owner: 'company',
      days: '2',
      when: 'before',
    }),
    newStep({ title: 'Meet your manager and team' }),
  ],
  firstDay: toFirstDayDraft(),
});

export const toDraft = (template: OnboardingTemplate): TemplateDraft => ({
  name: template.name,
  steps: template.tasks.map((task) =>
    newStep({
      kind: task.kind,
      title: task.title,
      note: task.note || '',
      days: String(Math.abs(task.dueDays)),
      when: task.dueDays < 0 ? 'before' : 'after',
      owner: task.owner,
      source: task.source || '',
    }),
  ),
  firstDay: toFirstDayDraft(template.firstDay),
});

/** Empty boxes are left out: the server clears what is missing. */
export const toFirstDay = (draft: FirstDayDraft) =>
  Object.fromEntries(
    Object.entries(draft)
      .map(([field, value]) => [field, value.trim()])
      .filter(([, value]) => value),
  ) as Partial<OnboardingFirstDay>;

export const toInput = (draft: TemplateDraft): OnboardingTemplateInput => ({
  name: draft.name.trim(),
  tasks: draft.steps.map((step) => ({
    kind: step.kind,
    title: step.title.trim(),
    note: step.note.trim() || undefined,
    // "0 days before" must not become minus zero
    dueDays:
      step.when === 'before' && Number(step.days)
        ? -Number(step.days)
        : Number(step.days),
    owner: step.kind === 'todo' ? step.owner : 'employee',
    source:
      step.kind === 'sign' || step.kind === 'read' ? step.source : undefined,
  })),
  firstDay: toFirstDay(draft.firstDay),
});

const LONGEST = { before: 90, after: 365 };

/** What to fix, by step key; `name` and `steps` are for the whole form. */
export const checkDraft = (draft: TemplateDraft): Record<string, string> => {
  const problems: Record<string, string> = {};
  if (!draft.name.trim()) problems.name = 'Enter a name.';
  if (!draft.steps.length) problems.steps = 'Add at least one step.';
  if (draft.steps.filter(({ kind }) => kind === 'bank').length > 1) {
    problems.steps = 'Ask for bank details only once.';
  }
  if (draft.steps.filter(({ kind }) => kind === 'ids').length > 1) {
    problems.steps = 'Ask for tax and pension numbers only once.';
  }
  draft.steps.forEach((step) => {
    if (!step.title.trim()) {
      problems[step.key] = 'Enter what needs to be done.';
    } else if (step.kind === 'sign' && !step.source) {
      problems[step.key] = 'Choose the letter to sign.';
    } else if (step.kind === 'read' && !step.source) {
      problems[step.key] = 'Choose the policy to read.';
    } else if (
      !/^\d+$/.test(step.days) ||
      Number(step.days) > LONGEST[step.when]
    ) {
      problems[step.key] = `Enter a number of days from 0 to ${
        LONGEST[step.when]
      }.`;
    }
  });

  return problems;
};

/** March 15, 2027. For a YYYY-MM-DD day, or a moment that starts with one. */
export const fullDay = (day: string) =>
  moment(day, 'YYYY-MM-DD').format('MMMM D, YYYY');

export const STATE_CHIP: Record<
  OnboardingTask['state'],
  'pending' | 'failed' | 'completed'
> = { waiting: 'pending', overdue: 'failed', done: 'completed' };

export const stateLabel = ({ state, waitingFor, kind }: OnboardingTask) => {
  if (state === 'done') return 'Done';
  if (kind === 'sign' && waitingFor === 'company') return 'Letter not sent';

  return state === 'overdue' ? 'Late' : 'Waiting';
};

/** "Starts March 15, 2027", or "Started" once that day has come. */
export const startWords = (day: string) =>
  `${moment(day, 'YYYY-MM-DD').isAfter(moment(), 'day') ? 'Starts' : 'Started'} ${fullDay(day)}`;
