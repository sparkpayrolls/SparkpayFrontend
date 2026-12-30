import { ApprovalStep, LeaveProgressStep } from 'src/api/types';
import { routeWords, withPassedOver } from './leave-approval.helpers';

const progress = (
  kind: LeaveProgressStep['kind'],
  label: string,
  status: LeaveProgressStep['status'] = 'to_come',
): LeaveProgressStep => ({
  kind,
  status,
  label,
  role: null,
  hint: null,
  at: null,
  person: null,
  forPerson: null,
  comment: null,
});
const step = (rest: Partial<ApprovalStep>) =>
  ({
    kind: 'manager',
    status: 'pending',
    approver: null,
    decidedBy: null,
    decidedAt: null,
    comment: null,
    note: null,
    ...rest,
  }) as ApprovalStep;
const tola = { id: 't', firstname: 'Tola', lastname: 'Obi', kind: 'employee' as const };

describe('every step of a leave request (M04-13)', () => {
  const shown = [
    progress('sent', 'Sent', 'done'),
    progress('manager', 'Kunle Obi approved', 'approved'),
    progress('hr', 'Waiting for HR', 'waiting'),
    progress('outcome', 'Approved'),
  ];

  it('puts a passed-over manager back where it was, with the reason', () => {
    const steps = [
      step({ status: 'approved' }),
      step({ status: 'skipped', note: 'manager_left' }),
      step({ kind: 'hr' }),
    ];
    const all = withPassedOver(shown, steps);

    expect(all.map((one) => one.label)).toEqual([
      'Sent',
      'Kunle Obi approved',
      'Passed over',
      'Waiting for HR',
      'Approved',
    ]);
    expect(all[2]).toEqual(
      expect.objectContaining({
        status: 'skipped',
        role: 'Manager further up',
        hint: 'The next manager up has left, so this went to HR.',
      }),
    );
  });

  it('names a manager HR closed by deciding first', () => {
    const steps = [
      step({ status: 'approved' }),
      step({ status: 'skipped', note: 'decided_by_hr', approver: tola }),
      step({ kind: 'hr' }),
    ];
    const closed = withPassedOver(shown, steps)[2];

    expect(closed.label).toBe('Tola Obi did not need to decide');
    expect(closed.hint).toBe('HR decided this before this manager did.');
  });

  it('shows each passed-over step once, with the reason, when the server sends them too', () => {
    const fromServer = [
      shown[0],
      shown[1],
      progress('manager', 'Passed over', 'skipped'),
      shown[2],
      shown[3],
    ];
    const steps = [
      step({ status: 'approved' }),
      step({ status: 'skipped', note: 'manager_left' }),
      step({ kind: 'hr' }),
    ];
    const all = withPassedOver(fromServer, steps);

    expect(all.filter((one) => one.status === 'skipped')).toHaveLength(1);
    expect(all[2]).toEqual(
      expect.objectContaining({
        role: 'Manager further up',
        hint: 'The next manager up has left, so this went to HR.',
      }),
    );
  });

  it('keeps the progress as it is when nothing was passed over or it does not fit', () => {
    expect(withPassedOver(shown, [step({}), step({ kind: 'hr' })])).toBe(shown);
    expect(withPassedOver(shown, null)).toBe(shown);
    const odd = withPassedOver(shown, [
      step({ status: 'skipped', note: 'no_line_manager' }),
      step({ kind: 'hr' }),
    ]);
    // not the same steps: the reason goes before the outcome
    expect(odd.map((one) => one.label)).toEqual([
      'Sent',
      'Kunle Obi approved',
      'Waiting for HR',
      'Passed over',
      'Approved',
    ]);
  });

  it('says the route in words', () => {
    expect(routeWords(1, null)).toBe(
      'New leave requests go to the line manager, then HR.',
    );
    expect(routeWords(3, 'administrator', 'Kemi Bello')).toBe(
      'New leave requests go to the line manager, then their manager, then the manager above them, then HR, then Kemi Bello.',
    );
  });
});
