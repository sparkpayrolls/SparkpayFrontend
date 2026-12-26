import {
  DecideProbationInput,
  Probation,
  ProbationOutcome,
} from 'src/api/types';
import { fullDay } from './onboarding.helpers';

export const OUTCOMES: { value: ProbationOutcome; label: string }[] = [
  { value: 'confirm', label: 'Confirm them in the job' },
  { value: 'extend', label: 'Extend probation' },
  { value: 'end', label: 'End employment' },
];

const RECOMMENDED: Record<ProbationOutcome, string> = {
  confirm: 'Confirm',
  extend: 'Extend',
  end: 'End',
};

export const recommendationText = ({ recommendation, status }: Probation) => {
  if (!recommendation) return status === 'active' ? 'Not yet' : 'None';
  const { outcome, extendTo } = recommendation;

  return extendTo
    ? `${RECOMMENDED[outcome]} to ${fullDay(extendTo)}`
    : RECOMMENDED[outcome];
};

/** Today where HR is, as YYYY-MM-DD. */
export const today = () => {
  const now = new Date();

  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
};

export type DecisionDraft = {
  outcome: ProbationOutcome | '';
  extendTo: string;
  reason: string;
  templateId: string;
};

export const checkDecision = (draft: DecisionDraft, endsOn: string) => {
  const problems: Partial<Record<keyof DecisionDraft, string>> = {};
  if (!draft.outcome) problems.outcome = 'Choose one.';
  if (draft.outcome === 'extend') {
    if (!(draft.extendTo > endsOn && draft.extendTo > today())) {
      problems.extendTo =
        'Choose a day after today and after the current review date.';
    }
    if (!draft.reason.trim()) problems.reason = 'Say why it is extended.';
  }

  return problems;
};

export const toDecision = (
  draft: DecisionDraft & { outcome: ProbationOutcome },
): DecideProbationInput => ({
  outcome: draft.outcome,
  ...(draft.outcome === 'extend'
    ? { extendTo: draft.extendTo, reason: draft.reason.trim() }
    : {}),
  ...(draft.templateId ? { templateId: draft.templateId } : {}),
});
