import { fireEvent, render, screen } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ApprovalRequest, BankChange } from 'src/api/types';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';

jest.mock('src/api', () => ({
  $api: {
    approvals: {
      approve: jest.fn(),
      getBankChange: jest.fn(),
      stopBankChange: jest.fn(),
    },
  },
}));

const getBankChange = $api.approvals.getBankChange as jest.Mock;
const stopBankChange = $api.approvals.stopBankChange as jest.Mock;

const change: BankChange = {
  id: 'change-1',
  status: 'pending',
  from: { bank: 'Old Bank', ending: '4433' },
  to: { bank: 'New Bank', ending: '6789' },
  requestedAt: '2027-01-05T09:00:00.000Z',
  appliesAt: null,
  closedAt: null,
  reason: null,
  accountName: 'BOLA EXAMPLE',
  nameChangedAt: null,
  employeeTold: true,
};
const approved: BankChange = {
  ...change,
  status: 'approved',
  appliesAt: '2027-01-07T12:00:00.000Z',
};
const request = (status: ApprovalRequest['status']): ApprovalRequest => ({
  id: 'request-1',
  type: 'bank_change',
  subjectId: 'change-1',
  status,
  waitingOn: status === 'pending' ? 'hr' : null,
  employee: { id: 'employee-1', firstname: 'Bola', lastname: 'Example' },
  steps: [],
  createdAt: '2027-01-05T09:00:00.000Z',
  updatedAt: '2027-01-05T09:00:00.000Z',
});
const show = (status: ApprovalRequest['status'], canDecide = true) =>
  render(
    <ApprovalDetails
      request={request(status)}
      canDecide={canDecide}
      onDecided={jest.fn()}
    />,
  );

describe('Bank change in Approvals (M01-06)', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows both accounts masked before the decision', async () => {
    getBankChange.mockResolvedValue(change);
    show('pending');

    expect(
      await screen.findByText('New Bank, ending in 6789'),
    ).toBeInTheDocument();
    expect(screen.getByText('Old Bank, ending in 4433')).toBeInTheDocument();
    expect(getBankChange).toHaveBeenCalledWith('change-1');
    expect(screen.queryByText('Stop this change')).not.toBeInTheDocument();
  });

  it('shows the name the bank has, and warns when their name changed', async () => {
    getBankChange.mockResolvedValue(change);
    const { unmount } = show('pending');
    expect(await screen.findByText('BOLA EXAMPLE')).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    unmount();

    getBankChange.mockResolvedValue({
      ...change,
      nameChangedAt: '2027-01-02T09:00:00.000Z',
    });
    show('pending');
    expect(await screen.findByRole('note')).toHaveTextContent(
      /^Their name on SparkPay was changed on .*2027.*Check that the account is really theirs/,
    );
  });

  it('asks HR to call when no email went out', async () => {
    getBankChange.mockResolvedValue({ ...approved, employeeTold: false });
    show('approved');
    expect(
      await screen.findByText(/we could not email the employee yet\. Call them/),
    ).toBeInTheDocument();
    expect(screen.getByText('Stop this change')).toBeInTheDocument();
  });

  it('can be stopped after approval, with a reason', async () => {
    getBankChange.mockResolvedValue(approved);
    stopBankChange.mockResolvedValue({
      ...approved,
      status: 'cancelled',
      reason: 'They did not ask',
    });
    show('approved');

    fireEvent.click(await screen.findByText('Stop this change'));
    expect(
      screen.getByText('Say why. The employee will see this.'),
    ).toBeInTheDocument();
    expect(stopBankChange).not.toHaveBeenCalled();

    fireEvent.change(
      screen.getByLabelText('Why should this change be stopped?'),
      { target: { value: 'They did not ask' } },
    );
    fireEvent.click(screen.getByText('Stop this change'));
    expect(
      await screen.findByText(/Pay stays with the old account/),
    ).toBeInTheDocument();
    expect(stopBankChange).toHaveBeenCalledWith('change-1', 'They did not ask');
    expect(screen.queryByText('Stop this change')).not.toBeInTheDocument();
  });

  it('cannot be stopped by someone who may only read', async () => {
    getBankChange.mockResolvedValue(approved);
    show('approved', false);

    expect(await screen.findByText(/^Approved\. Pay moves/)).toBeInTheDocument();
    expect(screen.queryByText('Stop this change')).not.toBeInTheDocument();
  });

  it('says so when the accounts do not load, and tries again', async () => {
    getBankChange
      .mockRejectedValueOnce(new HttpError('boom', 500, {}))
      .mockResolvedValue(change);
    show('pending');

    fireEvent.click(await screen.findByText('Try again'));
    expect(
      await screen.findByText('New Bank, ending in 6789'),
    ).toBeInTheDocument();
  });
});
