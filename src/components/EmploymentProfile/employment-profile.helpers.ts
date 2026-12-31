import { HttpError } from 'src/api/repo/http.error';
import {
  EmploymentProfile,
  EmploymentProfileImportReport,
  EmploymentProfileInput,
  EmploymentType,
  ProfilePerson,
} from 'src/api/types';

export const EMPLOYMENT_TYPE_OPTIONS: { value: EmploymentType; label: string }[] =
  [
    { value: 'full_time', label: 'Full time' },
    { value: 'part_time', label: 'Part time' },
    { value: 'contract', label: 'Contract' },
    { value: 'intern', label: 'Intern' },
    { value: 'temporary', label: 'Temporary' },
  ];

export const employmentTypeLabel = (type: EmploymentType | null) =>
  EMPLOYMENT_TYPE_OPTIONS.find((option) => option.value === type)?.label || '';

export const personName = (person: ProfilePerson | null) =>
  person ? `${person.firstname} ${person.lastname}` : '';

/** The columns the import reads. employeeId and managerEmployeeId also work. */
export const IMPORT_TEMPLATE_HEADERS = [
  'employeeEmail',
  'jobTitle',
  'department',
  'managerEmail',
  'location',
  'startDate',
  'employmentType',
  'staffNumber',
];

/**
 * M06-10: the staff number belongs to someone else in the company. The
 * message goes under the Staff number box, not at the bottom of the form.
 */
export const isStaffNumberClash = (error: HttpError) =>
  error.status === 409 &&
  /^another employee in this company already has this staff number$/i.test(
    error.rawMessage || '',
  );

/** M06-10: the server takes up to 30 characters. */
export const STAFF_NUMBER_MAX = 30;

/**
 * The staff number to show in the form, or undefined when the server did
 * not send the field (an older server), so it is neither shown nor sent.
 */
export const knownStaffNumber = (profile: EmploymentProfile) =>
  profile.staffNumber === undefined ? undefined : profile.staffNumber || '';

/**
 * What to send for the staff number: nothing when it is not known, the
 * trimmed text when set, and null to clear it on an existing profile.
 */
export const staffNumberPayload = (
  value: string | undefined,
  existing: boolean,
): Pick<EmploymentProfileInput, 'staffNumber'> => {
  if (value === undefined) return {};
  const trimmed = value.trim();
  if (trimmed) return { staffNumber: trimmed };

  return existing ? { staffNumber: null } : {};
};

export type EmploymentProfileFormValues = {
  jobTitle: string;
  department: string;
  managerEmployeeId: string;
  location: string;
  /** YYYY-MM-DD, or empty */
  startDate: string;
  employmentType: EmploymentType | '';
};

/**
 * Form values as the API expects them: text is trimmed (empty clears it),
 * no manager is null (which removes the manager), and an empty date or type
 * is left out.
 */
export const toProfilePayload = (
  values: EmploymentProfileFormValues,
): EmploymentProfileInput => {
  const payload: EmploymentProfileInput = {
    jobTitle: values.jobTitle.trim(),
    department: values.department.trim(),
    managerEmployeeId: values.managerEmployeeId || null,
    location: values.location.trim(),
  };
  if (values.startDate) payload.startDate = values.startDate;
  if (values.employmentType) payload.employmentType = values.employmentType;

  return payload;
};

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

export const importSummary = (report: EmploymentProfileImportReport) => {
  if (report.errors.length) {
    const rows = new Set(report.errors.map((error) => error.row)).size;
    return `Nothing was imported. Fix the ${plural(
      rows,
      'row',
    )} listed below and try again.`;
  }
  const counts = `${report.created} new, ${report.updated} updated`;
  if (report.applied) {
    return `Imported ${plural(report.total, 'row')}: ${counts}.`;
  }

  return `The file is ready: ${counts}. Nothing has been saved yet.`;
};
