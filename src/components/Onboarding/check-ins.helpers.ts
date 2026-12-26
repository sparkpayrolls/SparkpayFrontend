import { CheckInSettings } from 'src/api/types';

/** What HR types: days with commas, and one question on each line. */
export type SettingsDraft = {
  days: string;
  employeeQuestions: string;
  managerQuestions: string;
};

export const toSettingsDraft = (settings: CheckInSettings): SettingsDraft => ({
  days: settings.days.join(', '),
  employeeQuestions: settings.employeeQuestions.join('\n'),
  managerQuestions: settings.managerQuestions.join('\n'),
});

const lines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

export const toSettings = (draft: SettingsDraft): CheckInSettings => ({
  days: draft.days
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(Number),
  employeeQuestions: lines(draft.employeeQuestions),
  managerQuestions: lines(draft.managerQuestions),
});

const questionProblem = (questions: string[]) => {
  if (!questions.length) return 'Write at least one question.';
  if (questions.length > 5) return 'Ask up to 5 questions.';

  return questions.some((question) => question.length > 200)
    ? 'Keep each question to 200 characters.'
    : '';
};

const dayProblem = (days: number[]) => {
  if (days.some((day) => !Number.isInteger(day) || day < 1 || day > 365)) {
    return 'Use whole numbers from 1 to 365, such as 30, 60, 90.';
  }
  if (days.length > 6) return 'Choose up to 6 days.';

  return new Set(days).size === days.length ? '' : 'Use each day once.';
};

/** The problem with each box, for the boxes that have one. */
export const checkSettings = (settings: CheckInSettings) =>
  Object.fromEntries(
    [
      ['days', dayProblem(settings.days)],
      ['employeeQuestions', questionProblem(settings.employeeQuestions)],
      ['managerQuestions', questionProblem(settings.managerQuestions)],
    ].filter(([, problem]) => problem),
  ) as Partial<Record<keyof SettingsDraft, string>>;
