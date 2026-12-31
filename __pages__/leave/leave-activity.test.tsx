import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, LeaveActivityLine, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import LeaveActivityPage from '../../pages/leave/activity';
import LeaveBalancesPage from '../../pages/leave/balances';
import { chosen, pick, settle } from '../../test/dropdown';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    employee: { getEmployees: jest.fn() },
    approvals: { getRequest: jest.fn(), approve: jest.fn(), reject: jest.fn() },
    leave: {
      getActivity: jest.fn(),
      getActivityFilters: jest.fn(),
      getRequest: jest.fn(),
      getBalanceRows: jest.fn(),
      getBalanceSummary: jest.fn(),
      getDepartments: jest.fn(),
      getPolicies: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const api = $api.leave as unknown as Record<string, jest.Mock>;

const refused = (status: number, message: string) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
    config: { url: '/hr/leave/activity', method: 'get' },
  } as never);

const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const withGroups = (groups: [string, 'read' | 'write'][]) =>
  ({
    id: 'admin-1',
    isRoot: false,
    user: { firstname: 'Ada', lastname: 'Test' },
    role: {
      name: 'HR',
      permissions: groups.map(([group, level]) => ({ group, level })),
    },
  }) as unknown as Administrator;
const reader = withGroups([['Employee', 'read']]);

const line = (rest: Partial<LeaveActivityLine> = {}): LeaveActivityLine => ({
  at: '2027-01-06T09:00:00.000Z',
  when: '6 January 2027, 10:00',
  sentence: "Kunle Ojo approved Ada Obi's annual leave, 11 to 15 January 2027",
  action: 'approved',
  actor: { name: 'Kunle Ojo', kind: 'employee' },
  employee: { name: 'Ada Obi' },
  leaveType: 'Annual leave',
  dates: { from: '2027-01-11', to: '2027-01-15' },
  requestId: 'leave-1',
  ...rest,
});

const show = (administrator: Administrator = reader) =>
  renderWithStore(<LeaveActivityPage />, { user, administrator } as never);
const lastQuery = () =>
  api.getActivity.mock.calls[api.getActivity.mock.calls.length - 1][0];

beforeEach(() => {
  jest.resetAllMocks();
  config.setEnv({ NEXT_PUBLIC_FEATURE_LEAVE: 'true' });
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/leave/activity',
    asPath: '/leave/activity',
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });
  api.getActivity.mockResolvedValue({ lines: [line()], total: 1 });
  api.getActivityFilters.mockResolvedValue({
    actions: [
      { key: 'asked', label: 'Asked for leave' },
      { key: 'approved', label: 'Approved' },
      { key: 'document_opened', label: 'Opened a document' },
    ],
    actors: [
      { id: 'admin-9', name: 'Bola Adeyemi' },
      { id: 'emp-3', name: 'Kunle Ojo' },
    ],
  });
});

describe('Leave activity (M04-14)', () => {
  it('is the fifth Leave tab for admins who can see employees', async () => {
    api.getBalanceRows.mockResolvedValue({ rows: [], total: 0 });
    api.getPolicies.mockResolvedValue([]);
    api.getDepartments.mockResolvedValue([]);
    renderWithStore(<LeaveBalancesPage />, { user, administrator: reader } as never);
    const tabs = await screen.findByRole('navigation', { name: 'Leave' });
    expect(
      within(tabs)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Requests', 'Calendar', 'Balances', 'Policies', 'Activity']);
    expect(within(tabs).getByRole('link', { name: 'Activity' })).toHaveAttribute(
      'href',
      '/leave/activity',
    );
    await settle();
  });

  it('shows the sentence, when, names and type, and nothing else', async () => {
    const { container } = show();
    const sentence = await screen.findByText(
      "Kunle Ojo approved Ada Obi's annual leave, 11 to 15 January 2027",
    );
    const row = sentence.closest('tr') as HTMLElement;
    expect(row).toHaveTextContent('6 January 2027, 10:00');
    expect(within(row).getByText('Ada Obi, Annual leave')).toBeInTheDocument();
    expect(within(row).getByText('Kunle Ojo')).toBeInTheDocument();
    expect(screen.getByText('1 event', { selector: '.leave-tools__count' })).toBeInTheDocument();
    // never raw data or IDs
    const text = container.textContent || '';
    ['leave-1', '2027-01-11', '2027-01-15', 'T09:00', 'administrator'].forEach(
      (raw) => expect(text).not.toContain(raw),
    );
    expect(text).not.toContain('\u2014');
    // newest first is the server's order; asked a page at a time
    expect(lastQuery()).toEqual({
      employeeId: '',
      actorId: '',
      action: '',
      from: '',
      to: '',
      page: 1,
      limit: 25,
    });
    expect(document.querySelector('select')).toBeNull();
  });

  it('uses our date picker for From and To, never the browser one (chore-leave-polish)', async () => {
    show();
    await screen.findByText('1 event', { selector: '.leave-tools__count' });
    expect(document.querySelector('input[type="date"]')).toBeNull();
    const from = screen.getByLabelText('From');
    const to = screen.getByLabelText('To');
    expect(from.closest('.day-input')).not.toBeNull();
    expect(to.closest('.day-input')).not.toBeNull();
    expect(from).toHaveAttribute('placeholder', 'From');
    expect(to).toHaveAttribute('placeholder', 'To');
    fireEvent.change(from, { target: { value: 'January 4, 2027' } });
    await waitFor(() => expect(lastQuery().from).toBe('2027-01-04'));
    expect(from).toHaveValue('January 4, 2027');
  });

  it('says who did it in words a phone card can stand alone with', async () => {
    show();
    const sentence = await screen.findByText(
      "Kunle Ojo approved Ada Obi's annual leave, 11 to 15 January 2027",
    );
    const row = sentence.closest('tr') as HTMLElement;
    expect(row.querySelector('.leave-activity__who')).toHaveTextContent(
      'By Kunle Ojo',
    );
  });

  it('sends each filter, and starts again at page 1', async () => {
    api.getActivity.mockResolvedValue({ lines: [line()], total: 60 });
    show();
    await screen.findByText('60 events', { selector: '.leave-tools__count' });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(lastQuery().page).toBe(2));

    await pick('Who did it', 'Bola Adeyemi');
    expect(lastQuery()).toEqual(
      expect.objectContaining({ actorId: 'admin-9', page: 1 }),
    );
    await pick('What happened', 'Opened a document');
    expect(lastQuery()).toEqual(
      expect.objectContaining({ action: 'document_opened', actorId: 'admin-9' }),
    );
    fireEvent.change(screen.getByLabelText('From'), {
      target: { value: '2027-01-01' },
    });
    fireEvent.change(screen.getByLabelText('To'), {
      target: { value: '2027-01-31' },
    });
    await waitFor(() =>
      expect(lastQuery()).toEqual(
        expect.objectContaining({ from: '2027-01-01', to: '2027-01-31' }),
      ),
    );
    await settle();
  });

  it('offers SparkPay as who did it, and keeps the action labels from the server', async () => {
    show();
    await screen.findByText('1 event', { selector: '.leave-tools__count' });
    await pick('Who did it', 'SparkPay');
    expect(lastQuery().actorId).toBe('sparkpay');
    expect(chosen('What happened')).toBe('Everything');
  });

  it('does not ask with a start after the end', async () => {
    show();
    await screen.findByText('1 event', { selector: '.leave-tools__count' });
    const calls = api.getActivity.mock.calls.length;
    fireEvent.change(screen.getByLabelText('From'), {
      target: { value: '2027-02-01' },
    });
    await settle();
    fireEvent.change(screen.getByLabelText('To'), {
      target: { value: '2027-01-01' },
    });
    await settle();
    expect(
      screen.getByText('Choose a start date on or before the end date.'),
    ).toBeInTheDocument();
    // only the From change was asked for
    expect(api.getActivity.mock.calls.length).toBe(calls + 1);
  });

  it('shows loading rows first', async () => {
    api.getActivity.mockReturnValue(new Promise(() => {}));
    show();
    expect(await screen.findByText('Loading')).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  });

  it('says when nothing has happened yet', async () => {
    api.getActivity.mockResolvedValue({ lines: [], total: 0 });
    show();
    expect(await screen.findByText('Nothing here yet')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('says nobody matches, and clears the filters', async () => {
    show();
    await screen.findByText('1 event', { selector: '.leave-tools__count' });
    api.getActivity.mockResolvedValue({ lines: [], total: 0 });
    await pick('What happened', 'Asked for leave');
    expect(await screen.findByText('Nobody matches')).toBeInTheDocument();

    api.getActivity.mockResolvedValue({ lines: [line()], total: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Clear the filters' }));
    expect(await screen.findByText('1 event', { selector: '.leave-tools__count' })).toBeInTheDocument();
    expect(lastQuery().action).toBe('');
  });

  it('says the list did not load, in words, and tries again', async () => {
    api.getActivity.mockRejectedValueOnce(refused(500, 'Mongo exploded'));
    show();
    expect(
      await screen.findByText('This list did not load'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Mongo/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 event', { selector: '.leave-tools__count' })).toBeInTheDocument();
  });

  it('gives a swapped employee or person its own words, not the switch-off page', async () => {
    api.getActivity.mockRejectedValueOnce(refused(404, 'employee not found'));
    show();
    expect(
      await screen.findByText(
        'We could not find this employee. They may have been removed.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('employee not found')).toBeNull();

    api.getActivity.mockRejectedValueOnce(refused(404, 'person not found'));
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByText(
        'We could not find this person. They may have been removed.',
      ),
    ).toBeInTheDocument();

    api.getActivity.mockRejectedValueOnce(
      refused(400, 'from must be on or before to'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByText('Choose a start date on or before the end date.'),
    ).toBeInTheDocument();
  });

  it('says plainly when the server refuses access', async () => {
    api.getActivity.mockRejectedValue(refused(403, 'Forbidden resource'));
    show();
    expect(
      await screen.findByText('You cannot see leave activity'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText(/Forbidden resource/)).toBeNull();
  });

  it('is not opened for an admin who cannot see employees', async () => {
    show(withGroups([['Payroll', 'read']]));
    await settle();
    expect(api.getActivity).not.toHaveBeenCalled();
    expect(api.getActivityFilters).not.toHaveBeenCalled();
    expect(screen.queryByText('Leave activity')).toBeNull();
  });

  it('opens the request in the review panel, only when there is one', async () => {
    api.getActivity.mockResolvedValue({
      lines: [
        line(),
        line({
          sentence: 'Bola Adeyemi changed the annual leave policy',
          action: 'policy_changed',
          actor: { name: 'Bola Adeyemi', kind: 'administrator' },
          employee: null,
          leaveType: 'Annual leave',
          dates: null,
          requestId: null,
        }),
      ],
      total: 2,
    });
    api.getRequest.mockReturnValue(new Promise(() => {}));
    show();
    const policyRow = (
      await screen.findByText('Bola Adeyemi changed the annual leave policy')
    ).closest('tr') as HTMLElement;
    expect(
      within(policyRow).queryByRole('button', { name: 'Open the request' }),
    ).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Open the request' }));
    expect(await screen.findByText('Loading the leave')).toBeInTheDocument();
    expect(api.getRequest).toHaveBeenCalledWith('leave-1');
  });

  it('shows the switch-off page when leave is off', async () => {
    api.getActivity.mockRejectedValue(refused(404, 'Cannot GET /hr/leave/activity'));
    show();
    await waitFor(() =>
      expect(screen.queryByText('This list did not load')).toBeNull(),
    );
    await settle();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
