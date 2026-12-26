import { TimesheetEntry, TimesheetStatus } from 'src/api/types';
import { IStatusChip } from '../types';

const TIME_ZONE = 'Africa/Lagos';

/** The chip's look comes from statuses it already knows. */
export const TIMESHEET_STATUSES: Record<
  TimesheetStatus,
  { status: IStatusChip['status']; label: string }
> = {
  open: { status: 'draft', label: 'Not handed in' },
  submitted: { status: 'pending', label: 'Waiting for approval' },
  approved: { status: 'approved', label: 'Approved' },
  returned: { status: 'rejected', label: 'Sent back' },
  reopened: { status: 'processing', label: 'Reopened' },
};

/** A day and an hour in Nigeria, whatever the computer is set to. */
export const dayOf = (value: string | Date) =>
  new Date(value).toLocaleDateString('en-CA', { timeZone: TIME_ZONE });

export const clockTime = (value: string) =>
  new Date(value).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  });

export const addDays = (day: string, count: number) => {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + count);

  return date.toISOString().slice(0, 10);
};

/** The Monday of the week a day is in. */
export const mondayOf = (day: string) =>
  addDays(day, -((new Date(day).getUTCDay() + 6) % 7));

/** Mon 21 Dec */
export const dayLabel = (day: string) =>
  new Date(day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

/** 21 Dec to 27 Dec 2026 */
export const weekLabel = (monday: string) => {
  const day = (date: string, year?: 'numeric') =>
    new Date(date).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year,
      timeZone: 'UTC',
    });

  return `${day(monday)} to ${day(addDays(monday, 6), 'numeric')}`;
};

/** 2h 05m */
export const duration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  return hours
    ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m`
    : `${minutes}m`;
};

/** Whether some of it was on that day; one that crosses midnight is on both. */
export const isOnDay = (
  { startedAt, endedAt }: TimesheetEntry,
  date: string,
) => {
  // ending at midnight is not time on the next day
  const last = endedAt ? new Date(new Date(endedAt).getTime() - 1) : startedAt;

  return dayOf(startedAt) <= date && date <= dayOf(last);
};

/** Website (Acme) */
export const projectName = (project: { name: string; client: string } | null) =>
  project &&
  (project.client ? `${project.name} (${project.client})` : project.name);

/** 09:00 to 11:30 · Website (Acme) · Calls */
export const summaryOf = ({
  startedAt,
  endedAt,
  project,
  tags,
}: TimesheetEntry) =>
  [
    `${clockTime(startedAt)} to ${endedAt ? clockTime(endedAt) : 'now'}`,
    projectName(project),
    ...tags,
  ]
    .filter(Boolean)
    .join(' · ');

const CHANGE_NAMES = {
  added: 'Added by hand',
  changed: 'Edited',
  split: 'Split',
};

/** Says so when the times are not simply what the timer counted. */
export const markOf = ({ edits, clockOff }: TimesheetEntry) => {
  const last = edits[edits.length - 1];
  if (last) return `${CHANGE_NAMES[last.change]}: ${last.reason}`;

  return clockOff ? 'The clock on their device was wrong' : null;
};
