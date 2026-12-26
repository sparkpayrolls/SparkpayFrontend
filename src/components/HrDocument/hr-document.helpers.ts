import moment from 'moment';
import { HrDocument, HrDocumentKind, HrDocumentPerson } from 'src/api/types';
import { personName } from '../EmploymentProfile/employment-profile.helpers';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
const FILE_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
export const FILE_ACCEPT = '.pdf,.png,.jpg,.jpeg';

/** What is wrong with a chosen file, or nothing. The API checks again. */
export const fileProblem = (file: File) => {
  if (!FILE_TYPES.includes(file.type)) return 'Choose a PDF, PNG or JPG file.';
  if (file.size > MAX_FILE_BYTES) return 'Choose a file of 10 MB or less.';

  return undefined;
};

export const kindLabel = (kind: HrDocumentKind) =>
  kind === 'policy' ? 'Policy' : 'Letter';

export const audienceLabel = (document: HrDocument) =>
  document.kind === 'policy' ? 'Everyone' : personName(document.employee);

export const formatDay = (value: string | null) =>
  value ? moment(value).format('D MMM YYYY') : '';

export const completionLabel = (document: HrDocument) =>
  document.mustAcknowledge
    ? `${document.completion.confirmed} of ${document.completion.total}`
    : 'Not needed';

export const personStatus = (person: HrDocumentPerson) => {
  if (person.acknowledgedAt) {
    return `Confirmed on ${formatDay(person.acknowledgedAt)}`;
  }

  return person.openedAt
    ? `Opened on ${formatDay(person.openedAt)}, not confirmed`
    : 'Not opened yet';
};

export type ShareFormValues = {
  kind: HrDocumentKind;
  title: string;
  employeeId: string;
  mustAcknowledge: boolean;
  /** YYYY-MM-DD, or empty */
  dueDate: string;
  file: File | null;
};

export type ShareFormErrors = Partial<Record<keyof ShareFormValues, string>>;

export const checkShareForm = (
  values: ShareFormValues,
  today = moment().format('YYYY-MM-DD'),
): ShareFormErrors => {
  const errors: ShareFormErrors = {};
  if (!values.title.trim()) {
    errors.title = 'Enter a title.';
  }
  if (values.kind === 'letter' && !values.employeeId) {
    errors.employeeId = 'Choose who the letter is for.';
  }
  if (values.mustAcknowledge && values.dueDate && values.dueDate < today) {
    errors.dueDate = 'Choose today or a later date.';
  }
  const problem = values.file ? fileProblem(values.file) : 'Choose a file.';
  if (problem) {
    errors.file = problem;
  }

  return errors;
};

export const readAsDataUri = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

/**
 * Opens a file in a new tab. The tab opens before the link is asked for:
 * browsers block one that appears later.
 */
export const openInNewTab = async (getUrl: () => Promise<string>) => {
  const tab = window.open('', '_blank');
  if (tab) {
    tab.opener = null;
  }
  try {
    const url = await getUrl();
    if (tab) {
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
};

/** For a document that nobody has to confirm. */
export const openedLabel = (person: HrDocumentPerson) =>
  person.openedAt
    ? `Opened on ${formatDay(person.openedAt)}`
    : 'Not opened yet';
