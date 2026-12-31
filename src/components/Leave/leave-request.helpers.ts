import {
  LeaveDates,
  LeavePhase,
  LeaveRecordedBy,
  LeaveRequest,
  LeaveRequestStatus,
} from 'src/api/types';
import { addDays, dayLabel, dayOf } from '../TimeTracking/timesheet.helpers';
import { IStatusChip } from '../types';

/** The chip's look comes from statuses it already knows. */
export const LEAVE_STATUSES: Record<
  LeaveRequestStatus,
  { status: IStatusChip['status']; label: string }
> = {
  pending: { status: 'pending', label: 'Waiting' },
  approved: { status: 'approved', label: 'Approved' },
  rejected: { status: 'rejected', label: 'Declined' },
  cancelled: { status: 'draft', label: 'Cancelled' },
};

export const LEAVE_STATUS_OPTIONS = Object.entries(LEAVE_STATUSES).map(
  ([value, { label }]) => ({ value, label }),
);

export const daysText = (days: number) => {
  if (days === 0.5) return 'Half a day';

  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

/** Mon 3 May to Fri 7 May (morning) */
export const datesText = ({
  from,
  to,
  startsMidday,
  endsMidday,
}: LeaveDates) => {
  const first = `${dayLabel(from)}${startsMidday ? ' (afternoon)' : ''}`;
  const last = `${dayLabel(to)}${endsMidday ? ' (morning)' : ''}`;
  if (from === to) return endsMidday ? last : first;

  return `${first} to ${last}`;
};

/** May 2027 */
export const monthLabel = (month: string) =>
  new Date(`${month}-01`).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Every day of a month such as 2027-05. */
export const daysOfMonth = (month: string) => {
  const [year, number] = month.split('-').map(Number);
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();

  return Array.from({ length: count }, (_, index) =>
    addDays(`${month}-01`, index),
  );
};

export const monthBeside = (month: string, step: 1 | -1) => {
  const [year, number] = month.split('-').map(Number);

  return new Date(Date.UTC(year, number - 1 + step, 1))
    .toISOString()
    .slice(0, 7);
};

export const isoWeekday = (day: string) => new Date(day).getUTCDay() || 7;

export const naira = (kobo: number) =>
  `₦${(kobo / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** The server's reasons start small; on a page they are a sentence. */
export const sentence = (text: string) =>
  `${text.charAt(0).toUpperCase()}${text.slice(1)}${
    /[.?!]$/.test(text) ? '' : '.'
  }`;

// M04-09 to M04-11: the rebuilt screens

/** January 18, 2027 */
export const longDay = (day: string) =>
  new Date(day.slice(0, 10)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** The day of an ISO time, written in full. */
export const longDate = (at: string) => longDay(dayOf(at));

const dayMonth = (day: string) =>
  new Date(day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

/**
 * "11 to 15 January 2027", "30 December 2026 to 2 January 2027", or one day
 * in full: "December 29, 2026".
 */
export const rangeWords = (from: string, to: string) => {
  if (from === to) return longDay(from);
  const year = to.slice(0, 4);
  if (from.slice(0, 4) !== year) {
    return `${dayMonth(from)} ${from.slice(0, 4)} to ${dayMonth(to)} ${year}`;
  }
  if (from.slice(0, 7) === to.slice(0, 7)) {
    return `${Number(from.slice(8))} to ${dayMonth(to)} ${year}`;
  }

  return `${dayMonth(from)} to ${dayMonth(to)} ${year}`;
};

export const LEAVE_PHASES: Record<
  LeavePhase,
  { label: string; tone: 'info' | 'success' | 'warning' | 'neutral' | 'danger' }
> = {
  waiting: { label: 'Waiting', tone: 'info' },
  approved: { label: 'Approved', tone: 'success' },
  away_now: { label: 'Away now', tone: 'success' },
  finished: { label: 'Finished', tone: 'neutral' },
  not_approved: { label: 'Not approved', tone: 'danger' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export const LEAVE_PHASE_OPTIONS = Object.entries(LEAVE_PHASES).map(
  ([value, { label }]) => ({ value, label }),
);

/** The server sends the phase; this is only for an answer without one. */
export const phaseOf = (
  request: LeaveDates & { status: LeaveRequestStatus; phase?: LeavePhase },
  today = dayOf(new Date()),
): LeavePhase => {
  if (request.phase) return request.phase;
  if (request.status === 'pending') return 'waiting';
  if (request.status === 'rejected') return 'not_approved';
  if (request.status === 'cancelled') return 'cancelled';
  if (today < request.from) return 'approved';

  return today <= request.to ? 'away_now' : 'finished';
};

/** "AO" for Ada Obi */
export const initials = (
  person?: { firstname: string | null; lastname: string | null } | null,
) =>
  [person?.firstname, person?.lastname]
    .map((name) => (name || '').trim().charAt(0).toUpperCase())
    .join('') || '?';

/** ₦ 40,909: whole naira, as money is written across SparkPay. */
export const nairaWhole = (kobo: number) =>
  `₦ ${Math.round(kobo / 100).toLocaleString('en-NG')}`;

/** 180 KB */
export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/** Hands a file the API sent as base64 to the browser to save. */
export const saveBase64 = ({
  filename,
  data,
}: {
  filename: string;
  data: string;
}) => {
  const base64 = data.includes(',') ? data.slice(data.indexOf(',') + 1) : data;
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes]));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

/** Days and words: "1 day", "2.5 days". */
export const countDays = (days: number) =>
  `${days} ${days === 1 ? 'day' : 'days'}`;

/** chore-leave-polish: "Tola Obi (HR)", for leave someone recorded. */
export const recordedByText = (by: LeaveRecordedBy | null | undefined) =>
  by ? `${by.name} (${by.role === 'hr' ? 'HR' : 'manager'})` : null;

/** Whose note it is: whoever recorded it, or the employee. */
export const noteFrom = (
  request: Pick<LeaveRequest, 'recordedBy' | 'employee'>,
) =>
  `Note from ${
    request.recordedBy?.name || request.employee?.firstname || 'them'
  }`;
