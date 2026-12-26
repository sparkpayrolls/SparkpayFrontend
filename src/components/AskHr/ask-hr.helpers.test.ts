import { Ticket } from 'src/api/types';
import { firstReplyLabel, responseTimeLabel } from './ask-hr.helpers';

const due = (time: Date, rest: Partial<Ticket> = {}) =>
  firstReplyLabel({
    dueAt: time.toISOString(),
    firstRespondedAt: null,
    overdue: false,
    ...rest,
  } as Ticket);

it('shows a midnight target as the day that is ending', () => {
  // local time, so this holds in any time zone
  expect(due(new Date(2026, 11, 29, 0, 0))).toBe(
    'Due December 28, 2026, 11:59 pm',
  );
  expect(due(new Date(2026, 11, 29, 0, 0), { overdue: true })).toBe(
    'Late, was due December 28, 2026, 11:59 pm',
  );
});

it('words the usual reply time', () => {
  expect(responseTimeLabel(null)).toBe('No replies yet');
  expect(responseTimeLabel(0.4)).toBe('Under an hour');
  expect(responseTimeLabel(1)).toBe('1 hour');
  expect(responseTimeLabel(2.5)).toBe('2.5 hours');
});
