import { ApprovalStep } from 'src/api/types';
import {
  stepDecision,
  stepNoteLabel,
  stepRoleLabel,
} from './approvals.helpers';

const step = (decidedBy: ApprovalStep['decidedBy']) =>
  ({
    kind: 'manager',
    status: 'approved',
    approver: null,
    decidedBy,
    decidedAt: '2027-01-05T09:00:00.000Z',
  }) as unknown as ApprovalStep;
const bola = { id: 'bola', firstname: 'Bola', lastname: 'Adeyemi' };
const kunle = { id: 'kunle', firstname: 'Kunle', lastname: 'Ojo' };

describe('who decided a step (M04-11)', () => {
  it('names the line manager a stand-in decided for', () => {
    expect(
      stepDecision(step({ ...bola, kind: 'employee', forPerson: kunle })),
    ).toBe('Approved by Bola Adeyemi for Kunle Ojo');
  });

  it('says it as before otherwise', () => {
    expect(stepDecision(step({ ...kunle, kind: 'employee' }))).toMatch(
      /^Approved \(Kunle Ojo\)$/,
    );
    expect(
      stepDecision(step({ ...kunle, kind: 'employee', forPerson: null })),
    ).toMatch(/\(Kunle Ojo\)$/);
  });
});

describe('several managers on leave (M04-13)', () => {
  const at = (rest: Partial<ApprovalStep>) =>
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
  const named = (id: string, firstname: string) => ({
    id,
    firstname,
    lastname: 'Obi',
    kind: 'employee' as const,
  });

  it('names each manager level as the server counts them', () => {
    const steps = [
      at({ status: 'approved', approver: named('k', 'Kunle') }),
      at({ status: 'skipped', note: 'manager_left' }),
      at({ approver: named('t', 'Tola') }),
      at({ kind: 'hr' }),
    ];
    expect(stepRoleLabel(steps, 0)).toBe('Line manager');
    expect(stepRoleLabel(steps, 1)).toBe('Manager further up');
    expect(stepRoleLabel(steps, 2)).toBe('Manager 2 of 2');
    expect(stepRoleLabel(steps, 3)).toBe('HR');
    expect(stepRoleLabel([at({ approver: named('k', 'Kunle') })], 0)).toBe(
      'Line manager',
    );
  });

  it('says why a manager was passed over and who was asked next', () => {
    const steps = [
      at({ status: 'skipped', note: 'manager_is_requester' }),
      at({ status: 'skipped', note: 'manager_already_asked' }),
      at({ approver: named('t', 'Tola') }),
      at({ status: 'skipped', note: 'manager_deactivated' }),
      at({ kind: 'hr' }),
    ];
    expect(stepNoteLabel('manager_is_requester', steps, 0)).toBe(
      'The line manager is the person asking, so the next manager up was asked.',
    );
    expect(stepNoteLabel('manager_already_asked', steps, 1)).toBe(
      'The next manager up already has a step in this request, so the next manager up was asked.',
    );
    expect(stepNoteLabel('manager_deactivated', steps, 3)).toBe(
      'The next manager up is deactivated, so this went to HR.',
    );
    // without the steps, as before
    expect(stepNoteLabel('no_line_manager')).toBe(
      'No line manager is set, so this went to HR.',
    );
  });

  it('keeps the name on a step HR closed by deciding first', () => {
    const steps = [
      at({ status: 'approved', approver: named('k', 'Kunle') }),
      at({
        status: 'skipped',
        note: 'decided_by_hr',
        approver: named('t', 'Tola'),
      }),
      at({ kind: 'hr', status: 'approved' }),
    ];
    expect(stepDecision(steps[1])).toBe('Not needed (Tola Obi)');
    expect(stepNoteLabel('decided_by_hr', steps, 1)).toBe(
      'HR decided this before this manager did.',
    );
    expect(stepDecision(at({ status: 'skipped', note: 'manager_left' }))).toBe(
      'Passed over',
    );
  });
});
