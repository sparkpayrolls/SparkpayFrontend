import moment from 'moment';
import {
  Administrator,
  GrievanceStage,
  Ticket,
  TicketFigures,
  TicketReplyStatus,
  TicketStatus,
  TicketTopic,
  User,
} from 'src/api/types';

import { IStatusChip } from '../types';

type Option<T> = { value: T; label: string };

export const TOPIC_OPTIONS: Option<TicketTopic>[] = [
  { value: 'pay', label: 'Pay' },
  { value: 'leave', label: 'Leave' },
  { value: 'documents', label: 'Documents' },
  { value: 'grievance', label: 'Grievance' },
  { value: 'other', label: 'Something else' },
];

export const STATUS_OPTIONS: Option<TicketStatus>[] = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting_for_you', label: 'Waiting for employee' },
  { value: 'answered', label: 'Answered' },
];

/** Which color of status chip each one has. */
export const TICKET_CHIPS: Record<TicketStatus, IStatusChip['status']> = {
  new: 'processing',
  in_progress: 'pending',
  waiting_for_you: 'pending',
  answered: 'completed',
};

export const REPLY_OPTIONS: Option<TicketReplyStatus>[] = [
  { value: 'answered', label: 'This answers it' },
  { value: 'waiting_for_you', label: 'I need something from them' },
  { value: 'in_progress', label: 'I am still working on it' },
];

export const STAGE_OPTIONS: Option<GrievanceStage>[] = [
  { value: 'received', label: 'Received' },
  { value: 'under_review', label: 'Under review' },
  { value: 'hearing', label: 'Hearing' },
  { value: 'decision', label: 'Decision' },
];

const labelOf = <T>(options: Option<T>[], value: T) =>
  options.find((option) => option.value === value)?.label ?? '';

export const topicLabel = (topic: TicketTopic) => labelOf(TOPIC_OPTIONS, topic);
export const stageLabel = (stage: GrievanceStage) =>
  labelOf(STAGE_OPTIONS, stage);
export const statusLabel = (status: TicketStatus) =>
  labelOf(STATUS_OPTIONS, status);

export const formatTime = (value: string) =>
  moment(value).format('MMMM D, YYYY, h:mm a');

/**
 * A target can end at midnight. That is shown as 11:59 pm, because 12:00 am
 * carries the next day's date.
 */
const formatDeadline = (value: string) =>
  formatTime(moment(value).subtract(1, 'ms').toISOString());

/** What the "First reply" column says. */
export const firstReplyLabel = (
  ticket: Pick<Ticket, 'firstRespondedAt' | 'overdue' | 'dueAt'>,
) => {
  if (ticket.firstRespondedAt) return formatTime(ticket.firstRespondedAt);

  return `${ticket.overdue ? 'Late, was due' : 'Due'} ${formatDeadline(
    ticket.dueAt,
  )}`;
};

export const responseTimeLabel = (
  hours: TicketFigures['last30Days']['medianFirstResponseHours'],
) => {
  if (hours === null) return 'No replies yet';
  if (hours < 1) return 'Under an hour';

  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
};

export const administratorName = (administrator: Administrator) => {
  const user = administrator.user as User | undefined;

  return (
    [user?.firstname, user?.lastname].filter(Boolean).join(' ') ||
    'Unnamed administrator'
  );
};
