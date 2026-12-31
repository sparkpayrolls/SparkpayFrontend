import moment from 'moment';
import { EducationLevel, MaritalStatus, PersonalDetails } from 'src/api/types';

export const NOT_ADDED = 'Not added';

export const MARITAL_STATUS_LABELS: Record<MaritalStatus, string> = {
  single: 'Single',
  married: 'Married',
  divorced: 'Divorced',
  widowed: 'Widowed',
};

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  secondary: 'Secondary school',
  ond_nce: 'OND or NCE',
  degree_hnd: 'Degree or HND',
  masters: "Master's degree",
  doctorate: 'Doctorate',
  professional: 'Professional qualification',
  other: 'Other',
};

export type DetailRow = {
  title: string;
  value: string;
  /** two columns on a computer, so a normal email stays on one line */
  wide?: boolean;
};

const text = (value: string | null | undefined) =>
  value && value.trim() ? value : NOT_ADDED;

/** YYYY-MM-DD as "July 14, 1998", read as a calendar day. */
const day = (value: string | null | undefined) => {
  const parsed = value ? moment(value, 'YYYY-MM-DD', true) : null;
  return parsed?.isValid() ? parsed.format('MMMM D, YYYY') : NOT_ADDED;
};

/** YYYY-MM as "December 2020". */
const month = (value: string | null | undefined) => {
  const parsed = value ? moment(value, 'YYYY-MM', true) : null;
  return parsed?.isValid() ? parsed.format('MMMM YYYY') : NOT_ADDED;
};

const label = <T extends string>(
  labels: Record<T, string>,
  value: T | null | undefined,
) => {
  if (!value) return NOT_ADDED;
  return labels[value] || labels['other' as T] || NOT_ADDED;
};

const has = (details: PersonalDetails, field: keyof PersonalDetails) =>
  Object.prototype.hasOwnProperty.call(details, field);

/**
 * The M06-10 personal details, in the order they are shown. A field the
 * server did not send is left out, so an older server shows nothing new.
 */
export const personalRows = (details: PersonalDetails): DetailRow[] => {
  const rows: (DetailRow | null)[] = [
    has(details, 'dateOfBirth')
      ? { title: 'Date of birth', value: day(details.dateOfBirth) }
      : null,
    has(details, 'maritalStatus')
      ? {
          title: 'Marital status',
          value: label(MARITAL_STATUS_LABELS, details.maritalStatus),
        }
      : null,
    has(details, 'nationality')
      ? { title: 'Nationality', value: text(details.nationality) }
      : null,
    has(details, 'stateOfResidence')
      ? { title: 'State of residence', value: text(details.stateOfResidence) }
      : null,
    has(details, 'personalEmail')
      ? {
          title: 'Personal email',
          value: text(details.personalEmail),
          wide: true,
        }
      : null,
  ];

  return rows.filter((row): row is DetailRow => row !== null);
};

/** Highest education; empty when the server does not send it. */
export const educationRows = (details: PersonalDetails): DetailRow[] => {
  if (!has(details, 'education')) return [];
  const education = details.education || null;

  return [
    {
      title: 'Highest education',
      value: label(EDUCATION_LEVEL_LABELS, education?.level),
    },
    { title: 'School', value: text(education?.school) },
    { title: 'Course', value: text(education?.course) },
    { title: 'Finished', value: month(education?.finishedOn) },
  ];
};
