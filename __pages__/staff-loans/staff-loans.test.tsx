import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { setField } from '../../test/dropdown';
import { webcrypto } from 'crypto';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, StaffLoanDetails, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import * as csvFile from 'src/helpers/save-csv';
import { ImportLoanFile } from '@/components/StaffLoans/import-loan-file.component';
import { ImportLoanForm } from '@/components/StaffLoans/import-loan-form.component';
import { LeaverLoanCard } from '@/components/StaffLoans/leaver-loan-card.component';
import {
  EarlyRepaymentForm,
  NewTermsForm,
  SkipMonthForm,
  WriteOffForm,
} from '@/components/StaffLoans/loan-action-modals.component';
import {
  loanMoney,
  monthLabel,
  newRequestId,
  toKobo,
} from '@/components/StaffLoans/staff-loan.helpers';
import ListPage from '../../pages/staff-loans';
import LoanPage from '../../pages/staff-loans/[id]';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    staffLoan: {
      getLoans: jest.fn(),
      getSummary: jest.fn(),
      exportLoans: jest.fn(),
      getLoan: jest.fn(),
      getEntries: jest.fn(),
      getMonths: jest.fn(),
      pause: jest.fn(),
      resume: jest.fn(),
      skip: jest.fn(),
      undoSkip: jest.fn(),
      repayEarly: jest.fn(),
      writeOff: jest.fn(),
      proposeTerms: jest.fn(),
      cancelTerms: jest.fn(),
      importLoans: jest.fn(),
      getOutstanding: jest.fn(),
      getPayout: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('@/components/EmploymentProfile/employee-select.component', () => ({
  EmployeeSelect: ({
    onChange,
    error,
  }: {
    // eslint-disable-next-line no-unused-vars
    onChange(id: string): void;
    error?: string;
  }) => (
    <button type="button" onClick={() => onChange('employee-1')}>
      Pick Tunde {error}
    </button>
  ),
}));

const api = $api.staffLoan as unknown as Record<string, jest.Mock>;
const push = jest.fn();
const user = { id: 'u1', firstname: 'Ada', emailVerified: true } as User;
const admin = (level: 'read' | 'write', group = 'Payroll') =>
  ({
    id: 'a1',
    isRoot: false,
    user,
    role: { name: 'Finance', permissions: [{ group, level }] },
  } as unknown as Administrator);
const refused = (status: number, message = 'E11000') =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);
const at = (month: string) => ({ month, year: 2027 });
const line = (month: string, number: number, left: number) => ({
  number,
  period: at(month),
  amountKobo: 10_000_000,
  balanceAfterKobo: left,
});
const loan: StaffLoanDetails = {
  id: 'loan-1',
  employeeId: 'employee-1',
  employee: { id: 'employee-1', firstname: 'Tunde', lastname: 'Bello' },
  status: 'active',
  origin: 'hr',
  principalKobo: 50_000_000,
  instalmentKobo: 10_000_000,
  startPeriod: at('April'),
  expectedEndPeriod: at('September'),
  reason: null,
  imported: null,
  proposedTerms: null,
  agreement: null,
  balanceKobo: 30_000_000,
  paidOutKobo: 50_000_000,
  repaidKobo: 20_000_000,
  repaymentsMade: 2,
  nextRepayment: line('July', 3, 20_000_000),
  createdAt: '2027-03-01T10:00:00.000Z',
  schedule: {
    planned: [],
    remaining: [
      line('July', 3, 20_000_000),
      line('August', 4, 10_000_000),
      line('September', 5, 0),
    ],
  },
};
const month = {
  period: at('April'),
  state: 'taken' as const,
  amountKobo: 10_000_000,
  wantedKobo: 10_000_000,
  takenKobo: 10_000_000,
  overtakenKobo: 0,
  takenMoreThanOnce: false,
  reason: null,
};

const summary = {
  period: at('June'),
  runningLoans: 2,
  outstandingKobo: 90_000_000,
  dueThisMonthKobo: 15_000_000,
  takenThisMonthKobo: 0,
  missed: {
    months: 1,
    amountKobo: 12_000_000,
    latest: [
      {
        loanId: 'loan-2',
        employee: { id: 'employee-2', firstname: 'Ada', lastname: 'Obi' },
        period: at('May'),
        amountKobo: 12_000_000,
        reason: 'not_in_payroll',
      },
    ],
  },
};

const show = (Page: typeof ListPage, administrator = admin('write')) =>
  renderWithStore(<Page />, { user, administrator });
const type = (label: string, value: string) =>
  setField(label, value);
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));

beforeAll(() => {
  Object.defineProperty(global, 'crypto', {
    value: webcrypto,
    configurable: true,
  });
});

describe('Staff loans (M16-05)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    api.getPayout.mockResolvedValue({ payout: null, waiting: null });
    config.setEnv({ NEXT_PUBLIC_FEATURE_STAFF_LOANS: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/staff-loans',
      asPath: '/staff-loans',
      query: { id: 'loan-1' },
      push,
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getLoans.mockResolvedValue({ data: [loan] });
    api.getSummary.mockResolvedValue(summary);
    api.getLoan.mockResolvedValue(loan);
    api.getEntries.mockResolvedValue([]);
    api.getMonths.mockResolvedValue([month]);
  });
  afterEach(() => config.setEnv({}));

  it('writes and reads money exactly', () => {
    expect(loanMoney(25_515_500)).toBe('₦\u00a0255,155');
    expect(loanMoney(-10_050)).toBe('-₦\u00a0100.50');
    expect(toKobo('₦ 150,000.5')).toBe(15_000_050);
    expect(toKobo('0.29')).toBe(29);
    ['', '0', '-5', '1.234', 'abc', '1e5'].forEach((text) =>
      expect(toKobo(text)).toBeNull(),
    );
    expect(newRequestId()).toMatch(
      /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/,
    );
  });

  it('lists loans with what is left and what comes next', async () => {
    show(ListPage);
    const row = (
      await screen.findByRole('link', { name: 'Tunde Bello' })
    ).closest('tr') as HTMLElement;

    expect(within(row).getByText('₦ 300,000')).toBeInTheDocument();
    expect(within(row).getByText('₦ 100,000 in July 2027')).toBeInTheDocument();
    expect(within(row).getByText('Being repaid')).toBeInTheDocument();
  });

  it('shows what is owed, due and missed (M16-06)', async () => {
    show(ListPage);

    const figure = async (label: string) =>
      (await screen.findByText(label)).nextElementSibling;
    expect(await figure('Left to repay on 2 loans')).toHaveTextContent(
      '₦ 900,000',
    );
    expect(await figure('Still to take in June 2027')).toHaveTextContent(
      '₦ 150,000',
    );
    expect(await figure('Missed repayments')).toHaveTextContent(
      '1 (₦ 120,000)',
    );
    const missed = screen.getByRole('link', { name: 'Ada Obi' });
    expect(missed).toHaveAttribute('href', '/staff-loans/loan-2');
    expect(
      screen.getByText('They were not in that payroll'),
    ).toBeInTheDocument();
  });

  it('shows the loans even when the totals do not load', async () => {
    api.getSummary.mockRejectedValue(refused(500));
    show(ListPage);

    expect(
      await screen.findByRole('link', { name: 'Tunde Bello' }),
    ).toBeInTheDocument();
  });

  it('shows one employee, and downloads every loan (M16-06)', async () => {
    const save = jest.spyOn(csvFile, 'saveCsv').mockImplementation(() => {});
    const file = { filename: 'staff-loans-2027-06.csv', csv: 'Employee' };
    api.exportLoans.mockResolvedValue(file);
    show(ListPage);
    fireEvent.click(await screen.findByText(/Pick Tunde/));
    await waitFor(() =>
      expect(api.getLoans).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        employeeId: 'employee-1',
      }),
    );
    press('Download all loans (CSV)');

    await waitFor(() => expect(save).toHaveBeenCalledWith(file));
  });

  it('is off without the switch here, or on the server', async () => {
    api.getLoans.mockRejectedValue(refused(404));
    const { unmount } = show(ListPage);
    expect(
      await screen.findByText('This page is not available yet.'),
    ).toBeInTheDocument();
    unmount();

    api.getLoans.mockClear();
    config.setEnv({});
    show(ListPage);
    expect(api.getLoans).not.toHaveBeenCalled();
  });

  it('is closed to an administrator who cannot see payroll', () => {
    show(ListPage, admin('write', 'Employee'));
    show(LoanPage, admin('write', 'Employee'));

    expect(api.getLoans).not.toHaveBeenCalled();
    expect(api.getLoan).not.toHaveBeenCalled();
  });

  it('shows one loan, and why a month was missed', async () => {
    api.getMonths.mockResolvedValue([
      { ...month, state: 'missed', reason: 'deduction_removed' },
    ]);
    show(LoanPage, admin('read'));

    expect(
      await screen.findByText('Missed. The deduction was removed from payroll'),
    ).toBeInTheDocument();
    expect(screen.getByText('September 2027', { selector: 'dd' })).toBeTruthy();
    // read only: nothing to press
    expect(screen.queryByText('Change this loan')).toBeNull();
  });

  it('never calls too much money taken simply "taken"', () => {
    expect(monthLabel({ ...month, overtakenKobo: 500_000 })).toContain(
      '₦\u00a05,000 too much',
    );
    expect(monthLabel({ ...month, takenMoreThanOnce: true })).toContain(
      'twice',
    );
  });

  it('starts a paused loan again', async () => {
    api.getLoan.mockResolvedValue({ ...loan, status: 'paused' });
    show(LoanPage);
    await screen.findByText('Change this loan');
    expect(screen.queryByText('Still to come')).toBeNull();
    press('Start repayments again');

    await waitFor(() => expect(api.resume).toHaveBeenCalledWith('loan-1'));
  });

  it('undoes a skipped month', async () => {
    api.getMonths.mockResolvedValue([
      { ...month, period: at('July'), state: 'skipped' },
    ]);
    show(LoanPage);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Undo skip: July 2027' }),
    );

    await waitFor(() =>
      expect(api.undoSkip).toHaveBeenCalledWith('loan-1', at('July')),
    );
  });

  it('shows terms that wait for a signature, and can withdraw them', async () => {
    api.getLoan.mockResolvedValue({
      ...loan,
      proposedTerms: {
        id: 't1',
        instalmentKobo: 12_500_000,
        months: 3,
        note: null,
      },
    });
    show(LoanPage);
    expect(
      await screen.findByText(/waiting for the employee to sign/),
    ).toHaveTextContent('₦ 125,000 a month');
    press('Withdraw');

    await waitFor(() => expect(api.cancelTerms).toHaveBeenCalledWith('loan-1'));
  });

  it('skips the month that was chosen', async () => {
    const onDone = jest.fn();
    renderWithStore(
      <SkipMonthForm
        loan={loan}
        months={[at('July'), at('August')]}
        onDone={onDone}
      />,
      { user },
    );
    type('Month to skip', '1');
    press('Skip this month');

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.skip).toHaveBeenCalledWith('loan-1', at('August'));
  });

  it('records an early repayment once, however often it is tried', async () => {
    const onDone = jest.fn();
    api.repayEarly
      .mockRejectedValueOnce(refused(500))
      .mockResolvedValue({ loan, stillInPayroll: [] });
    renderWithStore(<EarlyRepaymentForm loan={loan} onDone={onDone} />, {
      user,
    });
    type('Amount paid', '300,001');
    press('Record repayment');
    expect(
      screen.getByText('Only ₦ 300,000 is left to repay.'),
    ).toBeInTheDocument();
    expect(api.repayEarly).not.toHaveBeenCalled();

    type('Amount paid', '50,000');
    type('Date paid', '2027-06-20');
    type('How it was paid', 'Bank transfer');
    press('Record repayment');
    expect(
      await screen.findByText('Repayment not recorded'),
    ).toBeInTheDocument();
    press('Record repayment');
    await waitFor(() => expect(onDone).toHaveBeenCalled());

    const [first, second] = api.repayEarly.mock.calls;
    expect(first[1]).toMatchObject({
      amountKobo: 5_000_000,
      paidOn: '2027-06-20',
    });
    // the same ID, so the server records one payment
    expect(second[1].requestId).toBe(first[1].requestId);
  });

  it('needs a reason to write a loan off, and says why it cannot yet', async () => {
    api.writeOff.mockRejectedValue(
      refused(
        409,
        'A repayment for this loan is already in a payroll. Write the loan off after that payroll is paid, or reject the payroll first.',
      ),
    );
    renderWithStore(<WriteOffForm loan={loan} onDone={jest.fn()} />, { user });
    press('Write off the loan');
    expect(api.writeOff).not.toHaveBeenCalled();
    type('Reason (the employee does not see this)', 'Agreed');
    press('Write off the loan');

    expect(await screen.findByText('Loan not written off')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('already in a payroll');
  });

  it('offers new terms only when they are different', async () => {
    const onDone = jest.fn();
    renderWithStore(<NewTermsForm loan={loan} onDone={onDone} />, { user });
    type('New monthly repayment', '100000');
    press('Offer new terms');
    expect(
      screen.getByText('This is what they repay now.'),
    ).toBeInTheDocument();
    type('New monthly repayment', '125000');
    press('Offer new terms');

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.proposeTerms).toHaveBeenCalledWith('loan-1', {
      instalmentKobo: 12_500_000,
    });
  });

  it('checks a file, then brings in the good rows', async () => {
    const ok = { row: 1, ok: true, loanId: null, problems: [], warnings: [] };
    api.importLoans.mockResolvedValue([
      ok,
      { ...ok, row: 2, ok: false, problems: ['open_loan_exists'] },
    ]);
    renderWithStore(<ImportLoanFile />, { user });
    const csv = [
      'employeeEmail,amountBorrowed,leftToRepay,monthlyRepayment,nextRepaymentMonth,startedOn',
      'a@x.com,"500,000",300000,100000,2027-04,2026-11-02',
      'b@x.com,500000,300000,100000,April,2026-11-02',
      'c@x.com,500000,300000.50,100000,2027-04,2026-11-02',
    ].join('\n');
    const file = new File([csv], 'loans.csv', { type: 'text/csv' });
    Object.assign(file, { text: async () => csv });
    fireEvent.change(screen.getByLabelText('CSV or Excel file'), {
      target: { files: [file] },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Check file' })).toBeEnabled(),
    );
    press('Check file');

    expect(
      await screen.findByText(/1 of 3 loans can be brought in/),
    ).toBeInTheDocument();
    expect(api.importLoans.mock.calls[0]).toEqual([
      [
        {
          email: 'a@x.com',
          originalKobo: 50_000_000,
          balanceKobo: 30_000_000,
          instalmentKobo: 10_000_000,
          startMonth: 'April',
          startYear: 2027,
          startedOn: '2026-11-02',
        },
        expect.objectContaining({ email: 'c@x.com', balanceKobo: 30_000_050 }),
      ],
      true,
    ]);
    // the numbers are the rows of the file
    const bad = screen.getByText('b@x.com').closest('tr') as HTMLElement;
    expect(within(bad).getByText('3')).toBeInTheDocument();
    const open = screen.getByText('c@x.com').closest('tr') as HTMLElement;
    expect(within(open).getByText('4')).toBeInTheDocument();
    expect(within(open).getByText(/already has an open loan/)).toBeTruthy();

    press('Bring in loans');
    expect(await screen.findByText(/1 of 3 loans brought in/)).toBeTruthy();
    expect(api.importLoans.mock.calls[1][1]).toBe(false);
  });

  it('brings in one loan from the form', async () => {
    api.importLoans.mockResolvedValue([
      { row: 1, ok: true, loanId: 'loan-9', problems: [], warnings: [] },
    ]);
    renderWithStore(<ImportLoanForm />, { user });
    press('Bring in loan');
    expect(screen.getByText(/Choose the employee/)).toBeInTheDocument();
    expect(api.importLoans).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(/Pick Tunde/));
    type('Amount borrowed', '500000');
    type('Left to repay today', '300000');
    type('Monthly repayment', '100000');
    type('Next payroll month to take a repayment', '2027-04');
    type('Date the loan was paid to them', '2026-11-02');
    press('Bring in loan');

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/staff-loans/loan-9'),
    );
    expect(api.importLoans.mock.calls[0][0][0]).toMatchObject({
      employeeId: 'employee-1',
      balanceKobo: 30_000_000,
    });
  });

  it('shows what a leaver owes only to people who can see payroll', async () => {
    api.getOutstanding.mockResolvedValue({
      totalKobo: 30_000_000,
      inPayrollKobo: 0,
      loans: [{ loanId: 'loan-1', balanceKobo: 30_000_000 }],
    });
    const card = <LeaverLoanCard employeeId="employee-1" />;
    const { unmount } = renderWithStore(card, {
      user,
      administrator: admin('write', 'Employee'),
    });
    expect(api.getOutstanding).not.toHaveBeenCalled();
    unmount();

    renderWithStore(card, { user, administrator: admin('read') });
    expect(await screen.findByText('₦ 300,000')).toBeInTheDocument();
  });
});
