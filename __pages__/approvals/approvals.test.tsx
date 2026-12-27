import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, ApprovalRequest, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import ApprovalsPage from '../../pages/approvals';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    approvals: {
      getRequests: jest.fn(),
      approve: jest.fn(),
      reject: jest.fn(),
    },
    profile: { getChange: jest.fn() },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getRequests = $api.approvals.getRequests as jest.Mock;
const approve = $api.approvals.approve as jest.Mock;
const reject = $api.approvals.reject as jest.Mock;
const getChange = $api.profile.getChange as jest.Mock;

const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;

const administratorWith = (level: 'read' | 'write') =>
  ({
    id: 'admin-1',
    isRoot: false,
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;

const leaveRequest: ApprovalRequest = {
  id: 'request-1',
  type: 'leave',
  subjectId: 'leave-1',
  status: 'pending',
  waitingOn: 'hr',
  employee: { id: 'employee-1', firstname: 'Bola', lastname: 'Example' },
  steps: [
    {
      kind: 'manager',
      status: 'skipped',
      approver: null,
      decidedBy: null,
      decidedAt: null,
      comment: null,
      note: 'no_line_manager',
    },
    {
      kind: 'hr',
      status: 'pending',
      approver: null,
      decidedBy: null,
      decidedAt: null,
      comment: null,
      note: null,
    },
  ],
  createdAt: '2026-12-20T09:00:00.000Z',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

const page = (data: ApprovalRequest[]) => ({
  message: 'approval requests',
  data,
  meta: { total: data.length, perPage: 10, page: 1, pageCount: 1 },
});

const renderPage = (level: 'read' | 'write' = 'write') =>
  renderWithStore(<ApprovalsPage />, {
    user,
    administrator: administratorWith(level),
  });

describe('Approvals page (F-04)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_APPROVALS: 'true' });
    getRequests.mockResolvedValue(page([leaveRequest]));
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/approvals',
      asPath: '/approvals',
      query: {},
      replace: jest.fn(),
    });
  });

  afterAll(() => config.setEnv({}));

  it('is hidden and loads nothing while the switch is off', async () => {
    config.setEnv({});
    renderPage();

    expect(
      await screen.findByText('This page is not available yet.'),
    ).toBeInTheDocument();
    expect(getRequests).not.toHaveBeenCalled();
  });

  it("is hidden when the server says the company's switch is off", async () => {
    getRequests.mockRejectedValue(new HttpError('Not found', 404, {}));
    renderPage();

    expect(
      await screen.findByText('This page is not available yet.'),
    ).toBeInTheDocument();
  });

  it('lists waiting requests first, and filters by type and status', async () => {
    renderPage();

    expect(await screen.findByText('Bola Example')).toBeInTheDocument();
    expect(getRequests).toHaveBeenLastCalledWith({ status: 'pending' });

    fireEvent.change(screen.getByLabelText('Type'), {
      target: { value: 'claim' },
    });
    await waitFor(() =>
      expect(getRequests).toHaveBeenLastCalledWith({
        page: 1,
        type: 'claim',
        status: 'pending',
      }),
    );

    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: '' },
    });
    await waitFor(() =>
      expect(getRequests).toHaveBeenLastCalledWith({ page: 1, type: 'claim' }),
    );
  });

  it('says when nothing is waiting', async () => {
    getRequests.mockResolvedValue(page([]));
    renderPage();

    expect(
      await screen.findByText('Nothing is waiting for a decision'),
    ).toBeInTheDocument();
  });

  it('shows an error with a way to try again', async () => {
    getRequests.mockRejectedValueOnce(new HttpError('Server error', 500, {}));
    renderPage();

    expect(
      await screen.findByText('We could not load the requests.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Bola Example')).toBeInTheDocument();
    expect(getRequests).toHaveBeenCalledTimes(2);
  });

  it('shows the steps and why a step went to HR', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));

    const steps = await screen.findByRole('list', { name: 'Steps' });
    expect(
      within(steps).getByText('No line manager is set, so this went to HR.'),
    ).toBeInTheDocument();
    expect(within(steps).getByText(/Any HR admin/)).toBeInTheDocument();
  });

  it('shows the manager step, then HR, and says deciding now overrides the manager', async () => {
    getRequests.mockResolvedValue(
      page([
        {
          ...leaveRequest,
          waitingOn: 'manager',
          steps: [
            {
              ...leaveRequest.steps[0],
              status: 'pending',
              note: null,
              approver: {
                id: 'manager-1',
                firstname: 'Mia',
                lastname: 'Manager',
                kind: 'employee',
              },
            },
            leaveRequest.steps[1],
          ],
        },
      ]),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));

    const steps = await screen.findByRole('list', { name: 'Steps' });
    const items = within(steps).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Line manager: Waiting (Mia Manager)');
    expect(items[1]).toHaveTextContent('HR: Waiting (Any HR admin)');
    expect(
      screen.getByText(/Deciding now overrides the\s+manager/),
    ).toBeInTheDocument();
  });

  it('explains a manager step HR overrode and an extra HR step that was skipped', async () => {
    getRequests.mockResolvedValue(
      page([
        {
          ...leaveRequest,
          status: 'approved',
          waitingOn: null,
          steps: [
            { ...leaveRequest.steps[0], note: 'decided_by_hr' },
            { ...leaveRequest.steps[1], status: 'approved' },
            {
              ...leaveRequest.steps[1],
              status: 'skipped',
              note: 'no_other_hr_admin',
            },
          ],
        },
      ]),
    );
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));

    const steps = await screen.findByRole('list', { name: 'Steps' });
    expect(
      within(steps).getByText('HR decided this before the line manager did.'),
    ).toBeInTheDocument();
    expect(
      within(steps).getByText(
        'No other HR admin could take this step, so it was skipped.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });

  it('approves a request', async () => {
    approve.mockResolvedValue({ ...leaveRequest, status: 'approved' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    await waitFor(() => expect(approve).toHaveBeenCalledWith('request-1', ''));
    expect(reject).not.toHaveBeenCalled();
  });

  describe('a profile change (M06-02)', () => {
    const changeRequest: ApprovalRequest = {
      ...leaveRequest,
      type: 'profile_change',
      subjectId: 'change-1',
    };
    const change = {
      id: 'change-1',
      status: 'pending',
      changes: [
        { field: 'lastname', from: 'Example', to: 'Adeyemi' },
        { field: 'taxId', from: null, to: '1234567890' },
      ],
      comment: null,
      createdAt: '2026-12-20T09:00:00.000Z',
      decidedAt: null,
    };
    const open = async () => {
      getRequests.mockResolvedValue(page([changeRequest]));
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: 'View' }));
    };

    it('shows the new values beside the old ones', async () => {
      getChange.mockResolvedValue(change);
      await open();

      expect(await screen.findByText('Adeyemi')).toBeInTheDocument();
      expect(getChange).toHaveBeenCalledWith('change-1');
      expect(screen.getByText('Was Example')).toBeInTheDocument();
      expect(screen.getByText('1234567890')).toBeInTheDocument();
      expect(screen.getByText('Nothing on file before')).toBeInTheDocument();
    });

    it('shows only the masked values once it is approved', async () => {
      getChange.mockResolvedValueOnce(change).mockResolvedValueOnce({
        ...change,
        status: 'approved',
        changes: [{ field: 'taxId', from: null, to: '•••7890' }],
      });
      approve.mockResolvedValue({ ...changeRequest, status: 'approved' });
      await open();
      await screen.findByText('1234567890');
      fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

      expect(await screen.findByText('•••7890')).toBeInTheDocument();
      expect(screen.queryByText('1234567890')).not.toBeInTheDocument();
    });

    it('says when an approved change was not saved', async () => {
      getChange.mockResolvedValue({ ...change, status: 'failed' });
      await open();

      expect(
        await screen.findByText(/make the change on their page/),
      ).toBeInTheDocument();
    });

    it('can load the changes again after a failure', async () => {
      getChange
        .mockRejectedValueOnce(new HttpError('E11000', 500, {}))
        .mockResolvedValueOnce(change);
      await open();

      expect(await screen.findByText('Changes not loaded')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByText('Adeyemi')).toBeInTheDocument();
    });
  });

  it('needs a reason to decline', async () => {
    reject.mockResolvedValue({ ...leaveRequest, status: 'rejected' });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Decline' }));

    expect(
      await screen.findByText('Say why you are declining this request.'),
    ).toBeInTheDocument();
    expect(reject).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Reason for declining'), {
      target: { value: 'Too many people out that week' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Decline' }));

    await waitFor(() =>
      expect(reject).toHaveBeenCalledWith(
        'request-1',
        'Too many people out that week',
      ),
    );
  });

  it('keeps the drawer open with the reason when a decision fails', async () => {
    approve.mockRejectedValue(new HttpError('Conflict', 409, {}));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));

    expect(await screen.findByText('Request not approved')).toBeInTheDocument();
  });

  it('hides approve and decline from someone who can only read', async () => {
    renderPage('read');
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));

    await screen.findByRole('list', { name: 'Steps' });
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Decline' })).toBeNull();
  });
});
