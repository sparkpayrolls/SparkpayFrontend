import { screen, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, HrBill, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import HrBillsPage from '../../pages/hr-suite/bills';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: { hrModules: { getBills: jest.fn() } },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getBills = $api.hrModules.getBills as jest.Mock;
// the worked example in the spec
const bill: HrBill = {
  id: 'b1',
  month: '2027-04',
  activeEmployees: 50,
  lines: [
    {
      kind: 'addon',
      name: 'Claims',
      feature: 'claims',
      priceModel: 'per_employee',
      amountKobo: 20000,
      days: 15,
      daysInMonth: 30,
      totalKobo: 500000,
    },
    {
      kind: 'plan',
      name: 'People',
      feature: null,
      priceModel: 'flat',
      amountKobo: 1000000,
      days: 30,
      daysInMonth: 30,
      totalKobo: 1000000,
    },
  ],
  totalKobo: 1500000,
  status: 'due',
  paidOn: null,
  createdAt: '2027-05-01T00:10:00.000Z',
};
const replace = jest.fn();
const show = (...groups: string[]) =>
  renderWithStore(<HrBillsPage />, {
    user: { id: 'u1', firstname: 'Ada', emailVerified: true } as User,
    administrator: {
      id: 'a1',
      isRoot: false,
      role: {
        name: 'Finance',
        permissions: groups.map((group) => ({ group, level: 'read' })),
      },
    } as unknown as Administrator,
  });

describe('HR bills (B-03)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_ASK_HR: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/hr-suite/bills',
      asPath: '/hr-suite/bills',
      query: {},
      replace,
    });
    getBills.mockResolvedValue([bill]);
  });
  afterEach(() => config.setEnv({}));

  it('shows the lines, the total and that it is due, and no more', async () => {
    show('Payroll');
    const april = await screen.findByRole('region', { name: 'April 2027' });

    expect(within(april).getByText('Due')).toBeInTheDocument();
    expect(
      within(april).getByText('₦200 for each of 50 employees, 15 of 30 days'),
    ).toBeInTheDocument();
    expect(within(april).getByText('₦5,000')).toBeInTheDocument();
    expect(within(april).getByText('₦15,000')).toBeInTheDocument();
    // this server takes nothing from a wallet
    expect(within(april).queryByText(/wallet/)).toBeNull();
  });

  it('says the day it is taken from the wallet', async () => {
    getBills.mockResolvedValue([
      { ...bill, chargeOn: '2099-05-04T00:00:00.000Z', problem: null },
    ]);
    show('Payroll');

    expect(
      await screen.findByText(
        'We will take this from your SparkPay wallet on May 4, 2099.',
      ),
    ).toBeInTheDocument();
  });

  it('says when the wallet is short, with the way to fund it', async () => {
    getBills.mockResolvedValue([
      {
        ...bill,
        chargeOn: '2027-05-04T00:00:00.000Z',
        problem: 'wallet_short',
      },
    ]);
    const { unmount } = show('Payroll', 'Transaction');
    expect(
      await screen.findByText(/There is not enough in your wallet\. Add money/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Fund your wallet' }),
    ).toHaveAttribute('href', '/transactions');
    unmount();

    // no link to a page they cannot open
    show('Payroll');
    await screen.findByText(/There is not enough in your wallet/);
    expect(screen.queryByRole('link', { name: 'Fund your wallet' })).toBeNull();
  });

  it('says when payroll comes first', async () => {
    getBills.mockResolvedValue([
      {
        ...bill,
        chargeOn: '2027-05-04T00:00:00.000Z',
        problem: 'payroll_first',
      },
    ]);
    show('Payroll');
    expect(
      await screen.findByText(/so that your payroll is not short/),
    ).toBeInTheDocument();
  });

  it('says how one was paid, and that a cancelled one is not owed', async () => {
    getBills.mockResolvedValue([
      { ...bill, status: 'paid', paidOn: '2027-05-04', paidFrom: 'wallet' },
      { ...bill, id: 'b2', month: '2027-03', status: 'cancelled' },
    ]);
    show('Payroll');

    expect(await screen.findByText('Paid')).toBeInTheDocument();
    expect(
      screen.getByText('Paid on May 4, 2027 from your SparkPay wallet.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('You owe nothing for this month.'),
    ).toBeInTheDocument();
  });

  it('has no bills with an older server', async () => {
    getBills.mockRejectedValue(new HttpError('Not found', 404, {}));
    show('Payroll');
    expect(await screen.findByText('No bills yet')).toBeInTheDocument();
  });

  it('can try again when they did not load', async () => {
    getBills.mockRejectedValue(new HttpError('Later', 500, {}));
    show('Payroll');
    expect(
      await screen.findByText('We could not load your bills.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
  });

  it('is only for people who can open payroll', () => {
    show('Employee');
    expect(getBills).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalled();
  });
});
