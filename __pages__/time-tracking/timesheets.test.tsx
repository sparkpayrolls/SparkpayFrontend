import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  ApprovalRequest,
  EmployeeTimesheet,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';
import TimesheetsPage from '../../pages/time-tracking/timesheets';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    timeTracking: {
      getTimesheets: jest.fn(),
      getTimesheet: jest.fn(),
      reopenTimesheet: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));

const api = $api.timeTracking as unknown as Record<string, jest.Mock>;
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
const show = (level: 'read' | 'write' = 'write') =>
  renderWithStore(<TimesheetsPage />, {
    user,
    administrator: {
      id: 'admin-1',
      isRoot: false,
      user,
      role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
    } as unknown as Administrator,
  });

const bola = { id: 'employee-1', firstname: 'Bola', lastname: 'Ade' };
const chidi = { id: 'employee-2', firstname: 'Chidi', lastname: 'Eze' };
const sheet: EmployeeTimesheet = {
  id: 'sheet-1',
  employee: bola,
  week: '2026-12-14',
  status: 'approved',
  comment: null,
  totalSeconds: 4 * 3600,
  days: [14, 15, 16, 17, 18, 19, 20].map((day) => ({
    date: `2026-12-${day}`,
    seconds: day < 16 ? 2 * 3600 : 0,
  })),
  entries: [
    {
      id: 'entry-1',
      name: 'Night work',
      project: { name: 'Website', client: 'Acme' },
      tags: ['Calls'],
      // 22:00 to 02:00 in Nigeria
      startedAt: '2026-12-14T21:00:00.000Z',
      endedAt: '2026-12-15T01:00:00.000Z',
      clockOff: false,
      edits: [{ at: '', change: 'added', reason: 'Forgot' }],
    },
  ],
};

describe('Weekly timesheets (M05-09)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/time-tracking/timesheets',
      asPath: '/time-tracking/timesheets',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    // answers for whichever week is asked, as the server does
    api.getTimesheets.mockImplementation(async (date: string) => {
      const monday = new Date(date);
      monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));

      return {
        week: monday.toISOString().slice(0, 10),
        timesheets: [
          {
            id: 'sheet-1',
            employee: bola,
            status: 'approved',
            submittedAt: '2026-12-21T08:00:00.000Z',
            totalSeconds: 4 * 3600,
          },
          {
            id: null,
            employee: chidi,
            status: 'open',
            submittedAt: null,
            totalSeconds: 300,
          },
        ],
      };
    });
    api.getTimesheet.mockResolvedValue(sheet);
  });
  afterAll(() => config.setEnv({}));

  it('lists last week first, and moves between weeks', async () => {
    show();
    const row = (await screen.findByText('Bola Ade')).closest('tr');
    expect(within(row as HTMLElement).getByText('4h 00m')).toBeInTheDocument();
    expect(screen.getByText('Not handed in')).toBeInTheDocument();
    // nothing to open until it is handed in
    expect(screen.queryByLabelText('View Chidi Eze')).not.toBeInTheDocument();

    const [[first]] = api.getTimesheets.mock.calls;
    fireEvent.click(screen.getByText('Week after'));
    await waitFor(() => expect(api.getTimesheets).toHaveBeenCalledTimes(2));
    const second = api.getTimesheets.mock.calls[1][0];
    expect(Date.parse(second) - Date.parse(first)).toBe(7 * 86_400_000);
    // that is this week, and there is nothing after it
    await screen.findByText('Bola Ade');
    expect(screen.getByText('Week after').closest('button')).toBeDisabled();
  });

  it('shows a week by day, and reopens it with a reason', async () => {
    api.reopenTimesheet.mockResolvedValue({
      ...sheet,
      status: 'reopened',
      comment: 'Wrong project',
    });
    show();
    fireEvent.click(await screen.findByLabelText('View Bola Ade'));
    const details = await screen.findByLabelText('Timesheet');
    expect(within(details).getByText(/^Mon,? 14 Dec$/)).toBeInTheDocument();
    // it crosses midnight, so it is on both days
    expect(
      within(details).getAllByText('22:00 to 02:00 · Website (Acme) · Calls'),
    ).toHaveLength(2);
    expect(within(details).getAllByText('Added by hand: Forgot')).toHaveLength(
      2,
    );

    fireEvent.click(screen.getByText('Reopen this week'));
    expect(await screen.findByText(/Say why, so/)).toBeInTheDocument();
    expect(api.reopenTimesheet).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Why does this week/), {
      target: { value: ' Wrong project ' },
    });
    fireEvent.click(screen.getByText('Reopen this week'));
    await waitFor(() =>
      expect(api.reopenTimesheet).toHaveBeenCalledWith(
        'sheet-1',
        'Wrong project',
      ),
    );
    await waitFor(() =>
      expect(screen.queryByText('Reopen this week')).not.toBeInTheDocument(),
    );
    expect(api.getTimesheets).toHaveBeenCalledTimes(2);
  });

  it('does not offer reopening to someone who can only read', async () => {
    show('read');
    fireEvent.click(await screen.findByLabelText('View Bola Ade'));
    await screen.findByLabelText('Timesheet');
    expect(screen.queryByText('Reopen this week')).not.toBeInTheDocument();
  });

  it('says so when the week changed meanwhile', async () => {
    api.reopenTimesheet.mockRejectedValue(
      refused(409, 'only an approved week can be reopened'),
    );
    show();
    fireEvent.click(await screen.findByLabelText('View Bola Ade'));
    fireEvent.change(await screen.findByLabelText(/Why does this week/), {
      target: { value: 'x' },
    });
    fireEvent.click(screen.getByText('Reopen this week'));
    expect(
      await screen.findByText(/This week is not approved any more/),
    ).toBeInTheDocument();
  });

  it('can be loaded again after a failure, and is off when switched off', async () => {
    api.getTimesheets.mockRejectedValueOnce(refused(500));
    show();
    fireEvent.click(await screen.findByText('Try again'));
    expect(await screen.findByText('Bola Ade')).toBeInTheDocument();

    api.getTimesheets.mockRejectedValueOnce(refused(404));
    fireEvent.click(screen.getByText('Week before'));
    await waitFor(() =>
      expect(screen.queryByText('Week before')).not.toBeInTheDocument(),
    );
  });

  it('shows the hours to whoever decides the request', async () => {
    const request = {
      id: 'request-1',
      type: 'timesheet',
      subjectId: 'sheet-1',
      status: 'pending',
      waitingOn: 'hr',
      employee: bola,
      steps: [],
      createdAt: '2026-12-21T08:00:00.000Z',
    } as unknown as ApprovalRequest;
    renderWithStore(
      <ApprovalDetails request={request} canDecide onDecided={jest.fn()} />,
      { user },
    );
    expect(
      await screen.findByText('14 Dec to 20 Dec 2026'),
    ).toBeInTheDocument();
    expect(api.getTimesheet).toHaveBeenCalledWith('sheet-1');
    // the drawer decides; reopening is on the timesheets page
    expect(screen.queryByText('Reopen this week')).not.toBeInTheDocument();
  });
});
