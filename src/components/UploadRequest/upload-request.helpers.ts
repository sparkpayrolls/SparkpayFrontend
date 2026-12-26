import moment from 'moment';
import { UploadRequest, UploadRequestState } from 'src/api/types';

export const MAX_PEOPLE = 100;

/** Common ones, offered while typing. Anything else can be typed too. */
export const COMMON_DOCUMENTS = [
  'Guarantor form',
  'Means of identification',
  'Passport photograph',
  'Degree certificate',
  'NYSC certificate',
];

export const STATES: { value: UploadRequestState; label: string }[] = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'overdue', label: 'Late' },
  { value: 'uploaded', label: 'Uploaded' },
];

export const stateLabel = (state: UploadRequestState) =>
  STATES.find(({ value }) => value === state)?.label ?? '';

/** The look of each state, borrowed from the payment statuses. */
export const STATE_CHIP: Record<
  UploadRequestState,
  'pending' | 'failed' | 'completed'
> = {
  waiting: 'pending',
  overdue: 'failed',
  uploaded: 'completed',
};

/** December 28, 2026 */
export const fullDay = (value: UploadRequest['uploadedAt']) =>
  value ? moment(value).format('MMMM D, YYYY') : '';

export type Person = { id: string; name: string };
export type AskFormValues = {
  title: string;
  note: string;
  people: Person[];
  /** YYYY-MM-DD, or empty */
  dueDate: string;
};
export type AskFormErrors = Partial<Record<keyof AskFormValues, string>>;

export const checkAskForm = (
  values: AskFormValues,
  today = moment().format('YYYY-MM-DD'),
): AskFormErrors => {
  const errors: AskFormErrors = {};
  if (!values.title.trim()) {
    errors.title = 'Enter the document you need.';
  }
  if (!values.people.length) {
    errors.people = 'Choose at least one employee.';
  } else if (values.people.length > MAX_PEOPLE) {
    errors.people = `Choose up to ${MAX_PEOPLE} employees at a time.`;
  }
  if (!values.dueDate) {
    errors.dueDate = 'Choose a due date.';
  } else if (values.dueDate < today) {
    errors.dueDate = 'Choose today or a later date.';
  }

  return errors;
};
