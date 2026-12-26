import { CheckInSettings } from 'src/api/types';

/** What HR types, one box for each day and question. */
export type SettingsDraft = {
  days: string[];
  employeeQuestions: string[];
  managerQuestions: string[];
};

export const toSettingsDraft = (settings: CheckInSettings): SettingsDraft => ({
  ...settings,
  days: settings.days.map(String),
});

/** Boxes left empty are not counted. */
const filled = (values: string[]) =>
  values.map((value) => value.trim()).filter(Boolean);

export const toSettings = (draft: SettingsDraft): CheckInSettings => ({
  days: filled(draft.days).map(Number),
  employeeQuestions: filled(draft.employeeQuestions),
  managerQuestions: filled(draft.managerQuestions),
});

const questionProblem = (questions: string[]) => {
  if (!questions.length) return 'Write at least one question.';
  if (questions.length > 5) return 'Ask up to 5 questions.';

  return questions.some((question) => question.length > 200)
    ? 'Keep each question to 200 characters.'
    : '';
};

const isWrongDay = (day: number) =>
  !Number.isInteger(day) || day < 1 || day > 365;

/** For a box as typed. An empty one is not counted, so it is not wrong. */
export const isWrongDayText = (text: string) =>
  !!text.trim() && isWrongDay(Number(text));

const dayProblem = (days: number[]) => {
  if (days.some(isWrongDay)) {
    return 'Use whole numbers from 1 to 365.';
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
