import { ApprovalStep } from 'src/api/types';
import { stepDecision } from './approvals.helpers';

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
