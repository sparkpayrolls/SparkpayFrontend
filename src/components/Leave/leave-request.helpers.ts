import { LeaveDates, LeaveRequestStatus } from 'src/api/types';
import { addDays, dayLabel } from '../TimeTracking/timesheet.helpers';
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
