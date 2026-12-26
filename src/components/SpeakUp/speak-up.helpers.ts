import moment from 'moment';
import { IStatusChip } from '../types';
import {
  SpeakUpConcern,
  SpeakUpReplyStatus,
  SpeakUpStatus,
} from 'src/api/types';

type Option<T> = { value: T; label: string };

export const CONCERN_OPTIONS: Option<SpeakUpConcern>[] = [
  { value: 'conduct', label: 'Behaviour at work' },
  { value: 'harassment', label: 'Bullying or harassment' },
  { value: 'fraud', label: 'Fraud, theft or bribery' },
  { value: 'safety', label: 'Health and safety' },
  { value: 'other', label: 'Something else' },
];

export const STATUS_OPTIONS: Option<SpeakUpStatus>[] = [
  { value: 'new', label: 'New' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting_for_you', label: 'Waiting for the reporter' },
  { value: 'closed', label: 'Closed' },
];

export const REPORT_CHIPS: Record<SpeakUpStatus, IStatusChip['status']> = {
  new: 'processing',
  in_progress: 'pending',
  waiting_for_you: 'pending',
  closed: 'completed',
};

export const REPLY_OPTIONS: Option<SpeakUpReplyStatus>[] = [
  { value: 'waiting_for_you', label: 'I need something from them' },
  { value: 'in_progress', label: 'We are still looking into it' },
  { value: 'closed', label: 'This closes the report' },
];

const labelOf = <T>(options: Option<T>[], value: T) =>
  options.find((option) => option.value === value)?.label ?? '';

export const concernLabel = (concern: SpeakUpConcern) =>
  labelOf(CONCERN_OPTIONS, concern);
export const statusLabel = (status: SpeakUpStatus) =>
  labelOf(STATUS_OPTIONS, status);

/** Reports carry a day such as `2026-12-26`, never a time. */
export const formatDay = (day: string) =>
  moment(day, 'YYYY-MM-DD').format('MMMM D, YYYY');
