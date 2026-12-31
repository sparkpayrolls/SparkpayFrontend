import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ReactElement } from 'react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  ApprovalRequest,
  LeaveBalance,
  LeaveRequest,
  LeaveRequestPreview,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { saveCsv } from 'src/helpers/save-csv';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';
import { AdjustBalanceForm } from '@/components/Leave/adjust-balance-form.component';
import {
  datesText,
  daysOfMonth,
  monthBeside,
  naira,
} from '@/components/Leave/leave-request.helpers';
import { RecordLeaveForm } from '@/components/Leave/record-leave-form.component';
import LeavePage from '../../pages/leave';
import BalancesPage from '../../pages/leave/balances';
import CalendarPage from '../../pages/leave/calendar';
import { chosen, pick, settle } from '../../test/dropdown';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    leave: {
      getRequests: jest.fn(),
      getRequest: jest.fn(),
      previewRequest: jest.fn(),
      suggestEnd: jest.fn(),
      recordLeave: jest.fn(),
      cancelRequest: jest.fn(),
      getCalendar: jest.fn(),
      getCalendarPage: jest.fn(),
      getBalances: jest.fn(),
      getBalanceRows: jest.fn(),
      exportBalances: jest.fn(),
      getEmployeeBalances: jest.fn(),
      adjustBalance: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/save-csv', () => ({ saveCsv: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));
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
      Pick Tobi {error}
    </button>
  ),
}));

const api = $api.leave as unknown as Record<string, jest.Mock>;
const refused = (status: number, message = 'E11000') =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);
const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const withLevel = (level: 'read' | 'write') =>
  ({
    id: 'admin-1',
    isRoot: false,
    user,
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;
const show = (page: ReactElement, level: 'read' | 'write' = 'write') =>
  renderWithStore(page, { user, administrator: withLevel(level) });

const tobi = { id: 'employee-1', firstname: 'Tobi', lastname: 'Test' };
const request: LeaveRequest = {
  id: 'leave-1',
  policyId: 'policy-1',
  policyName: 'Annual leave',
  type: 'annual',
  paid: true,
  from: '2027-05-03',
  to: '2027-05-07',
  startsMidday: false,
  endsMidday: true,
  days: 4.5,
  note: 'A wedding',
  status: 'pending',
  onBehalf: false,
  comment: null,
  decidedAt: null,
  createdAt: '2027-04-01T09:00:00.000Z',
  employee: tobi,
};
const balance: LeaveBalance = {
  policyId: 'policy-1',
  name: 'Annual leave',
  type: 'annual',
  paid: true,
  year: 2027,
  yearly: 20,
  earned: 20,
  carriedOver: 3,
  carryExpiresOn: null,
  lapsed: 0,
  adjusted: 0,
  approved: 2,
  pending: 4.5,
  available: 16.5,
};
const preview: LeaveRequestPreview = {
  days: 3,
  holidays: [],
  available: 10,
  problem: null,
  teammatesAway: 0,
  pay: null,
};
const page = <T,>(data: T[]) => ({ data, meta: undefined });

beforeEach(() => {
  jest.resetAllMocks();
  config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/leave',
    asPath: '/leave',
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });
  api.getRequests.mockResolvedValue(page([request]));
  api.getRequest.mockResolvedValue(request);
  api.getBalanceRows.mockResolvedValue({
    rows: [
      {
        employee: tobi,
        left: 16.5,
        total: 23,
        used: 6.5,
        booked: 4.5,
        carriedOver: 3,
      },
    ],
    total: 1,
  });
  api.getEmployeeBalances.mockResolvedValue([balance]);
  api.previewRequest.mockResolvedValue(preview);
  api.suggestEnd.mockResolvedValue({
    lastDay: null,
    days: 0,
    endsMidday: false,
    notCounted: [],
    available: 0,
    limit: 'available',
  });
});

describe('leave words', () => {
  it('says the dates, with the halves', () => {
    expect(datesText(request)).toMatch(
      /^Mon,? 3 May to Fri,? 7 May \(morning\)$/,
    );
    expect(
      datesText({ ...request, to: '2027-05-03', endsMidday: false }),
    ).toMatch(/^Mon,? 3 May$/);
  });

  it('knows the days of a month and the months beside it', () => {
    expect(daysOfMonth('2028-02')).toHaveLength(29);
    expect(daysOfMonth('2027-12').slice(-1)).toEqual(['2027-12-31']);
    expect(monthBeside('2027-12', 1)).toBe('2028-01');
    expect(monthBeside('2027-01', -1)).toBe('2026-12');
    expect(naira(4090909)).toBe('₦40,909.09');
  });
});

describe('Leave requests page (M04-04)', () => {
  it('asks for nothing while the switch is off', () => {
    config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: '' });
    show(<LeavePage />);
    expect(api.getRequests).not.toHaveBeenCalled();
  });

  it('lists leave and filters by status', async () => {
    show(<LeavePage />);
    expect(await screen.findByText('Tobi Test')).toBeInTheDocument();
    expect(screen.getByText('4.5 days')).toBeInTheDocument();
    // the list opens on the ones waiting for an answer
    expect(api.getRequests).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      phase: 'waiting',
    });

    await pick('Status', 'Approved');
    await waitFor(() =>
      expect(api.getRequests).toHaveBeenLastCalledWith({
        page: 1,
        limit: 10,
        phase: 'approved',
      }),
    );
  });

  it('cancels leave with a reason', async () => {
    api.cancelRequest.mockResolvedValue({
      ...request,
      status: 'cancelled',
      comment: 'Dates changed',
    });
    show(<LeavePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Tobi Test' }),
    );
    const cancel = await screen.findByRole('button', {
      name: 'Cancel this leave',
    });
    fireEvent.click(cancel);
    expect(
      screen.getByText('Say why you are cancelling this leave.'),
    ).toBeInTheDocument();
    expect(api.cancelRequest).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Reason for cancelling'), {
      target: { value: ' Dates changed ' },
    });
    fireEvent.click(cancel);
    await waitFor(() =>
      expect(
        screen.queryByLabelText('Reason for cancelling'),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText('Dates changed')).toBeInTheDocument();
    expect(api.cancelRequest).toHaveBeenCalledWith('leave-1', 'Dates changed');
    expect(
      screen.queryByRole('button', { name: 'Cancel this leave' }),
    ).not.toBeInTheDocument();
  });

  it('shows what unpaid leave takes off pay', async () => {
    api.getRequest.mockResolvedValue({
      ...request,
      paid: false,
      pay: {
        months: [
          {
            month: '2027-05',
            days: 3,
            daysInMonth: 21,
            amountKobo: 4_285_714,
          },
        ],
        takenKobo: 4_285_714,
        problem: null,
      },
    });
    show(<LeavePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Tobi Test' }),
    );
    expect(
      await screen.findByText('₦42,857.14 comes off their salary.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('May 2027: 3 of 21 days, ₦42,857.14'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/right yourself/)).not.toBeInTheDocument();
  });

  it.each([
    ['payroll_started', /put it right yourself in the next payroll/],
    ['payroll_started', /took more off for this leave than it costs now/],
    ['payroll_waiting', /SparkPay looks again every hour/],
    ['payroll_waiting', /reject that payroll and make it again/],
    ['in_two_payrolls', /Reject the one that is not needed/],
    ['left_out', /pay them for that month in another payroll/],
    ['paid_in_parts', /take it off yourself/],
    ['not_all_taken', /or for their pay up to their last day/],
    ['below_zero', /Take a deduction out/],
    ['outside_paid_days', /If they are staying, cancel their exit/],
    ['not_saved', /Payroll is not up to date with this leave yet/],
  ] as const)('says what to do when pay is %s', async (problem, words) => {
    api.getRequest.mockResolvedValue({
      ...request,
      paid: false,
      status: 'cancelled',
      pay: { months: [], takenKobo: 0, problem },
    });
    show(<LeavePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Tobi Test' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(words);
  });

  it('lets a reader look, not record or cancel', async () => {
    show(<LeavePage />, 'read');
    fireEvent.click(
      await screen.findByRole('button', { name: 'View Tobi Test' }),
    );
    expect(await screen.findByText('A wedding')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Record leave' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Cancel this leave' }),
    ).not.toBeInTheDocument();
  });

  it('can try again after a failure', async () => {
    api.getRequests.mockRejectedValueOnce(refused(500));
    show(<LeavePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Tobi Test')).toBeInTheDocument();
  });

  it('says so when the company does not have leave', async () => {
    api.getRequests.mockRejectedValue(refused(404));
    show(<LeavePage />);
    await waitFor(() =>
      expect(
        screen.queryByRole('navigation', { name: 'Leave' }),
      ).not.toBeInTheDocument(),
    );
  });
});

describe('Recording leave for someone', () => {
  const fill = async () => {
    fireEvent.click(screen.getByRole('button', { name: /Pick Tobi/ }));
    await pick('Leave', /Annual leave/);
    fireEvent.change(screen.getByLabelText('First day'), {
      target: { value: '2027-05-03' },
    });
    fireEvent.change(screen.getByLabelText('Last day'), {
      target: { value: '2027-05-05' },
    });
    await settle();
  };

  it('says what is missing', () => {
    render(<RecordLeaveForm onDone={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Record leave' }));
    expect(screen.getByText(/Choose who it is for/)).toBeInTheDocument();
    expect(screen.getByText('Choose the leave.')).toBeInTheDocument();
    expect(api.recordLeave).not.toHaveBeenCalled();
  });

  it('counts the days, then records them', async () => {
    const onDone = jest.fn();
    api.recordLeave.mockResolvedValue(request);
    render(<RecordLeaveForm onDone={onDone} />);
    await fill();
    await pick('On the last day', 'Morning only');
    expect(await screen.findByText('3 days')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record leave' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(request));
    expect(api.recordLeave).toHaveBeenCalledWith({
      employeeId: 'employee-1',
      policyId: 'policy-1',
      from: '2027-05-03',
      to: '2027-05-05',
      startsMidday: false,
      endsMidday: true,
    });
    await settle();
  });

  it('shows what unpaid days cost and who takes it off', async () => {
    api.previewRequest.mockResolvedValue({
      ...preview,
      pay: {
        months: [
          { month: '2027-05', days: 3, daysInMonth: 22, amountKobo: 4090909 },
        ],
        totalKobo: 4090909,
        comesOffPay: false,
      },
    });
    render(<RecordLeaveForm onDone={jest.fn()} />);
    await fill();
    expect(
      await screen.findByText(
        'Unpaid in May 2027: 3 of 22 days, ₦40,909.09. One day is worth ₦13,636.36: their monthly salary shared over the 22 days it pays for that month.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Payroll does not take this off for you yet/),
    ).toBeInTheDocument();
  });

  it('says where their days run out, and uses them all (M04-06)', async () => {
    api.suggestEnd.mockResolvedValue({
      lastDay: '2027-05-07',
      days: 4.5,
      endsMidday: true,
      notCounted: [],
      available: 4.5,
      limit: 'available',
    });
    render(<RecordLeaveForm onDone={jest.fn()} />);
    await fill();
    expect(
      await screen.findByText(
        'Their 4.5 days left end on Friday, 7 May 2027 at midday.',
      ),
    ).toBeInTheDocument();
    expect(api.suggestEnd).toHaveBeenLastCalledWith({
      employeeId: 'employee-1',
      policyId: 'policy-1',
      from: '2027-05-03',
      startsMidday: false,
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use all 4.5 days' }));
    await settle();
    expect(screen.getByLabelText('Last day')).toHaveValue('May 7, 2027');
    expect(chosen('On the last day')).toBe('Morning only');
    expect(
      screen.queryByRole('button', { name: 'Use all 4.5 days' }),
    ).not.toBeInTheDocument();
  });

  it('says when they have no days of this leave left', async () => {
    render(<RecordLeaveForm onDone={jest.fn()} />);
    await fill();
    expect(
      await screen.findByText('They have no days of this leave left.'),
    ).toBeInTheDocument();
  });

  it('does not record what cannot be saved', async () => {
    api.previewRequest.mockResolvedValue({
      ...preview,
      problem: 'only 2 days are left',
    });
    render(<RecordLeaveForm onDone={jest.fn()} />);
    await fill();
    expect(
      await screen.findByText('Only 2 days are left.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record leave' })).toBeDisabled();
  });
});

describe('Leave balances page', () => {
  it('shows what each person has, and saves the file', async () => {
    const file = { filename: 'leave.csv', csv: 'Name' };
    api.exportBalances.mockResolvedValue(file);
    show(<BalancesPage />, 'read');
    const row = await screen.findByRole('row', { name: /Tobi Test/ });
    expect(row).toHaveTextContent('16.5 of 23');
    // 6.5 in all, 4.5 of them booked: each day is in one column only
    const cells = within(row).getAllByRole('cell');
    expect(cells[2]).toHaveTextContent(/^2$/);
    expect(cells[3]).toHaveTextContent(/^4.5$/);
    expect(
      screen.queryByRole('button', { name: /^Adjust/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Download this list' }));
    await waitFor(() => expect(saveCsv).toHaveBeenCalledWith(file));
  });

  it('searches once they stop typing', async () => {
    show(<BalancesPage />);
    await screen.findByRole('row', { name: /Tobi Test/ });
    fireEvent.change(screen.getByLabelText('Find an employee'), {
      target: { value: 'Tobi' },
    });
    await waitFor(() =>
      expect(api.getBalanceRows).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'Tobi', page: 1 }),
      ),
    );
  });

  it('adds half days with a reason', async () => {
    const onSaved = jest.fn();
    api.adjustBalance.mockResolvedValue([balance]);
    render(
      <AdjustBalanceForm
        employeeId="employee-1"
        balance={balance}
        onSaved={onSaved}
      />,
    );
    const days = screen.getByLabelText('Days to add');
    fireEvent.change(days, { target: { value: '1.2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Say why.')).toBeInTheDocument();
    expect(api.adjustBalance).not.toHaveBeenCalled();

    fireEvent.change(days, { target: { value: '-1.5' } });
    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: 'Taken before SparkPay' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(api.adjustBalance).toHaveBeenCalledWith('employee-1', 'policy-1', {
      days: -1.5,
      reason: 'Taken before SparkPay',
      year: 2027,
    });
  });
});

describe('Leave calendar page', () => {
  const month = new Date().toISOString().slice(0, 7);
  // the page of people the server sends with view=people
  const answer = (first = `${month}-01`, withLeave = true) => ({
    days: Array.from({ length: 28 }, (_, index) => {
      const date = `${first.slice(0, 7)}-${String(index + 1).padStart(2, '0')}`;
      const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();

      return {
        date,
        ...(date === `${month}-02` ? { holiday: 'Company day' } : {}),
        workDay: weekday !== 0 && weekday !== 6,
        awayApproved: 0,
      };
    }),
    people: withLeave
      ? [
          {
            employee: tobi,
            entries: [
              {
                id: 'leave-1',
                from: `${month}-03`,
                to: `${month}-04`,
                startsMidday: false,
                endsMidday: false,
                status: 'pending' as const,
                label: 'Annual leave',
              },
            ],
          },
        ]
      : [],
    total: withLeave ? 1 : 0,
  });

  it('gives each person a row, in words as well as colours', async () => {
    api.getCalendarPage.mockResolvedValue(answer());
    show(<CalendarPage />);
    const row = await screen.findByRole('row', { name: /Tobi Test/ });
    expect(row).toHaveTextContent('Annual leave (Waiting)');
    // one bar over both days, outlined while it waits
    expect(row.querySelectorAll('.leave-month__bar.is-waiting')).toHaveLength(
      1,
    );
    expect(
      screen.getByText('Holiday: Company day'),
    ).toBeInTheDocument();
  });

  it('moves to the next month and drops the one before', async () => {
    api.getCalendarPage.mockResolvedValueOnce(answer());
    show(<CalendarPage />);
    await screen.findByRole('row', { name: /Tobi Test/ });
    const next = monthBeside(month, 1);
    api.getCalendarPage.mockResolvedValueOnce(answer(`${next}-01`, false));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Month after' }));
    });
    expect(
      await screen.findByText('Nobody has leave this month.'),
    ).toBeInTheDocument();
    expect(api.getCalendarPage).toHaveBeenLastCalledWith({
      from: `${next}-01`,
      to: daysOfMonth(next).slice(-1)[0],
      page: 1,
      perPage: 25,
    });
  });
});

describe('A leave request in Approvals', () => {
  it('shows the dates and the note', async () => {
    render(
      <ApprovalDetails
        request={
          {
            id: 'approval-1',
            type: 'leave',
            subjectId: 'leave-1',
            status: 'pending',
            waitingOn: 'hr',
            steps: [],
            employee: tobi,
            createdAt: '2027-04-01T09:00:00.000Z',
          } as unknown as ApprovalRequest
        }
        canDecide
        onDecided={jest.fn()}
      />,
    );
    const leave = await screen.findByRole('region', { name: 'Leave' });
    expect(await within(leave).findByText('A wedding')).toBeInTheDocument();
    expect(within(leave).getByText('4.5 days')).toBeInTheDocument();
    expect(api.getRequest).toHaveBeenCalledWith('leave-1');
  });
});
