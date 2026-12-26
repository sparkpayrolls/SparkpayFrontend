import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, TimeReport, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import {
  LIVE_REFRESH_MS,
  LiveTimers,
} from '@/components/TimeTracking/live-timers.component';
import ReportsPage from '../../pages/time-tracking/reports';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    timeTracking: {
      getLive: jest.fn(),
      getReport: jest.fn(),
      exportReport: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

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
const administrator = {
  id: 'admin-1',
  isRoot: false,
  user,
  role: { name: 'HR', permissions: [{ group: 'Employee', level: 'read' }] },
} as unknown as Administrator;
const show = () => renderWithStore(<ReportsPage />, { user, administrator });

const bola = { id: 'employee-1', firstname: 'Bola', lastname: 'Ade' };
const chidi = { id: 'employee-2', firstname: 'Chidi', lastname: 'Eze' };
const live = {
  timers: [
    {
      employee: chidi,
      name: '',
      project: null,
      status: 'paused',
      startedAt: '2026-12-08T08:00:00.000Z',
      workedSeconds: 1800,
    },
  ],
};
const report: Omit<TimeReport, 'from' | 'to'> = {
  totalSeconds: 5 * 3600,
  billableSeconds: 3 * 3600,
  unconfirmedSeconds: 0,
  byEmployee: [
    { employee: bola, seconds: 5 * 3600, billableSeconds: 3 * 3600 },
  ],
  byProject: [
    {
      project: { id: 'p-1', name: 'Website', client: 'Acme', billable: true },
      seconds: 3 * 3600,
    },
    { project: null, seconds: 2 * 3600 },
  ],
  byClient: [
    { client: 'Acme', seconds: 3 * 3600, billableSeconds: 3 * 3600 },
    { client: null, seconds: 2 * 3600, billableSeconds: 0 },
  ],
  missing: [
    { employee: chidi, week: '2026-12-07', status: 'returned', seconds: 300 },
  ],
};

describe('Live view and reports (M05-10)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/time-tracking/reports',
      asPath: '/time-tracking/reports',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getLive.mockResolvedValue(live);
    api.getReport.mockImplementation(async (from: string, to: string) => ({
      ...report,
      from,
      to,
    }));
  });
  afterAll(() => config.setEnv({}));

  it('shows who is working, the hours, and missing timesheets', async () => {
    show();
    const now = await screen.findByLabelText('Working now');
    expect(await within(now).findByText('Paused')).toBeInTheDocument();
    expect(within(now).getByText('No name yet')).toBeInTheDocument();
    expect(within(now).getByText('09:00 (an earlier day)')).toBeInTheDocument();

    expect(await screen.findByText('Total time')).toBeInTheDocument();
    expect(screen.getByText('Website (Acme)')).toBeInTheDocument();
    expect(screen.getByText('No project')).toBeInTheDocument();
    expect(screen.getByText('No client')).toBeInTheDocument();
    expect(screen.getByText('7 Dec to 13 Dec 2026')).toBeInTheDocument();
    expect(screen.getByText('Sent back')).toBeInTheDocument();
    expect(screen.queryByText(/left on/)).not.toBeInTheDocument();
  });

  it('starts with this week and changes the days', async () => {
    show();
    await screen.findByText('Total time');
    fireEvent.click(screen.getByText('Last week'));
    await waitFor(() => expect(api.getReport).toHaveBeenCalledTimes(2));
    const [from, to] = api.getReport.mock.calls[1];
    expect(new Date(from).getUTCDay()).toBe(1);
    expect(Date.parse(to) - Date.parse(from)).toBe(6 * 86_400_000);

    // an empty box asks for nothing
    fireEvent.change(screen.getByLabelText('First day'), {
      target: { value: '' },
    });
    expect(api.getReport).toHaveBeenCalledTimes(2);
    fireEvent.change(screen.getByLabelText('First day'), {
      target: { value: '2026-11-01' },
    });
    await waitFor(() =>
      expect(api.getReport).toHaveBeenLastCalledWith('2026-11-01', to),
    );
  });

  it('says what is wrong with the days', async () => {
    api.getReport.mockRejectedValueOnce(
      refused(400, 'choose up to 3 months at a time'),
    );
    show();
    expect(
      await screen.findByText('Choose up to 3 months at a time.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByText('Total time')).toBeInTheDocument();
  });

  it('downloads the file for the days shown', async () => {
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    URL.createObjectURL = jest.fn(() => 'blob:file');
    URL.revokeObjectURL = jest.fn();
    api.exportReport.mockResolvedValue({ filename: 'time.csv', csv: 'Date' });
    show();
    await screen.findByText('Total time');
    fireEvent.click(screen.getByText(/^Download/));
    await waitFor(() => expect(click).toHaveBeenCalled());
    expect(api.exportReport).toHaveBeenCalledWith(
      ...api.getReport.mock.calls[0],
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:file');
    click.mockRestore();
  });

  it('says when there is nothing, and when the switch is off', async () => {
    api.getReport.mockImplementationOnce(async (from: string, to: string) => ({
      ...report,
      from,
      to,
      totalSeconds: 0,
      missing: [],
    }));
    show();
    expect(
      await screen.findByText('Nobody tracked time on these days.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Download/).closest('button')).toBeDisabled();

    api.getReport.mockRejectedValueOnce(refused(404));
    fireEvent.click(screen.getByText('Last month'));
    await waitFor(() =>
      expect(screen.queryByText('Last month')).not.toBeInTheDocument(),
    );
  });

  it('keeps the live view fresh, and keeps trying', async () => {
    jest.useFakeTimers();
    try {
      renderWithStore(<LiveTimers />, { user });
      await act(async () => undefined);
      expect(screen.getByText('Chidi Eze')).toBeInTheDocument();

      api.getLive.mockRejectedValueOnce(refused(500));
      await act(async () => {
        jest.advanceTimersByTime(LIVE_REFRESH_MS);
      });
      expect(screen.getByText(/We will keep trying/)).toBeInTheDocument();
      // the last answer stays
      expect(screen.getByText('Chidi Eze')).toBeInTheDocument();

      api.getLive.mockResolvedValue({ timers: [] });
      await act(async () => {
        jest.advanceTimersByTime(LIVE_REFRESH_MS);
      });
      expect(
        screen.getByText('Nobody has a timer on right now.'),
      ).toBeInTheDocument();
      expect(screen.queryByText(/keep trying/)).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
});
