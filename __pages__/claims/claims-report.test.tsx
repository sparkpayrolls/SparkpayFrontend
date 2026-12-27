import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, ClaimReport, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import {
  monthLabel,
  moveMonth,
  payLabel,
  thisMonth,
} from '@/components/Claims/claim.helpers';
import ReportPage from '../../pages/claims/report';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: { claims: { getReport: jest.fn() } },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getReport = $api.claims.getReport as jest.Mock;
const refused = (status: number) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message: 'E11000' } },
  } as never);
const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const show = () =>
  renderWithStore(<ReportPage />, {
    user,
    administrator: {
      id: 'admin-1',
      isRoot: false,
      user,
      role: {
        name: 'HR',
        permissions: [{ group: 'Employee', level: 'read' }],
      },
    } as unknown as Administrator,
  });
const none = { people: 0, workKobo: 0, expensesKobo: 0, paidKobo: 0 };
const reportFor = (month: string): ClaimReport => ({
  month,
  people: 3,
  workKobo: 6_000_000,
  expensesKobo: 1_850_000,
  paidKobo: 3_000_000,
  departments: [
    {
      department: 'Sales',
      people: 2,
      workKobo: 6_000_000,
      expensesKobo: 0,
      paidKobo: 3_000_000,
    },
    { ...none, department: null, people: 1, expensesKobo: 1_850_000 },
  ],
});

describe('Claims report (M03-05)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_CLAIMS: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/claims/report',
      asPath: '/claims/report',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    getReport.mockImplementation(async (month: string) => reportFor(month));
  });
  afterAll(() => config.setEnv({}));

  it('adds up this month by department', async () => {
    show();
    const sales = (await screen.findByText('Sales')).closest(
      'tr',
    ) as HTMLElement;
    expect(within(sales).getByText('₦60,000')).toBeInTheDocument();
    expect(within(sales).getByText('₦30,000')).toBeInTheDocument();
    expect(screen.getByText('No department')).toBeInTheDocument();
    expect(getReport).toHaveBeenCalledWith(thisMonth());
    expect(screen.getByText('Month after')).toBeDisabled();
  });

  it('goes back a month, and says when there is nothing', async () => {
    show();
    await screen.findByText('Sales');
    const before = moveMonth(thisMonth(), -1);
    getReport.mockResolvedValue({ ...none, month: before, departments: [] });
    fireEvent.click(screen.getByText('Month before'));
    expect(
      await screen.findByText('No approved claims in this month'),
    ).toBeInTheDocument();
    expect(getReport).toHaveBeenLastCalledWith(before);
    expect(screen.getByText(monthLabel(before))).toBeInTheDocument();
  });

  it('can be loaded again after a failure', async () => {
    getReport.mockRejectedValueOnce(refused(500));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Sales')).toBeInTheDocument();
  });

  it('shows nothing while the server has claims off', async () => {
    getReport.mockRejectedValue(refused(404));
    show();
    await waitFor(() =>
      expect(screen.queryByText('Month before')).not.toBeInTheDocument(),
    );
  });

  it('says where the money is', () => {
    const now = '2026-12';
    const on = (state: 'posted' | 'paid', month: string, year = 2026) =>
      payLabel({ state, month, year }, now);
    expect(moveMonth('2026-01', -1)).toBe('2025-12');
    expect(payLabel(null, now)).toBe('');
    expect(on('posted', 'December')).toBe('On the December 2026 payslip');
    expect(on('posted', 'January', 2027)).toBe('On the January 2027 payslip');
    expect(on('paid', 'November')).toBe('Paid with the November 2026 payroll');
    expect(on('posted', 'November')).toBe(
      'Not paid in November 2026. Check that payroll.',
    );
    expect(payLabel({ state: 'waiting', month: null, year: null }, now)).toBe(
      'Not on a payslip yet',
    );
  });
});
