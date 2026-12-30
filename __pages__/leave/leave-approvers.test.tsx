import { fireEvent, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, LeaveApprovalSettings } from 'src/api/types';
import { LeaveApproversPanel } from '@/components/Leave/leave-approvers-modal.component';
import { chosen, dropdown, pick, settle } from '../../test/dropdown';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    leave: {
      getApprovalSettings: jest.fn(),
      saveApprovalSettings: jest.fn(),
    },
    admin: { getAdministrators: jest.fn() },
  },
}));

const getSettings = $api.leave.getApprovalSettings as jest.Mock;
const saveSettings = $api.leave.saveApprovalSettings as jest.Mock;
const getAdministrators = $api.admin.getAdministrators as jest.Mock;

const refused = (status: number, message: string) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);

const owner = {
  id: 'admin-root',
  isRoot: true,
  user: { firstname: 'Ada', lastname: 'Owner' },
} as unknown as Administrator;
const hrWith = (level: 'read' | 'write') =>
  ({
    id: 'admin-hr',
    isRoot: false,
    user: { firstname: 'Tola', lastname: 'Hr' },
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;

const settings = (
  rest: Partial<LeaveApprovalSettings> = {},
): LeaveApprovalSettings => ({
  managerLevels: 1,
  secondStep: null,
  secondStepAdministrator: null,
  ...rest,
});

const renderPanel = (canChange: boolean, administrator = owner) =>
  renderWithStore(<LeaveApproversPanel canChange={canChange} />, {
    administrator,
  } as never);

beforeEach(() => {
  getSettings.mockReset().mockResolvedValue(settings());
  saveSettings.mockReset().mockImplementation(async (input) =>
    settings({
      managerLevels: input.managerLevels,
      secondStep: input.secondStep,
    }),
  );
  getAdministrators.mockReset().mockResolvedValue({
    data: [
      {
        id: 'admin-kemi',
        isRoot: false,
        user: { firstname: 'Kemi', lastname: 'Bello' },
      },
    ],
  });
});

describe('Who approves leave (M04-13)', () => {
  it('starts at one manager and shows the route', async () => {
    renderPanel(true);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Loading who approves leave',
    );
    expect(
      await screen.findByText(
        'New leave requests go to the line manager, then HR.',
      ),
    ).toBeInTheDocument();
    expect(chosen('How many managers approve leave')).toBe(
      '1 manager: the line manager',
    );
    expect(chosen('Step after HR')).toBe('No step after HR');
    // the shared dropdown, never the browser's own
    expect(document.querySelector('select')).toBeNull();
    await settle();
  });

  it('saves two managers and a second HR admin as the whole form', async () => {
    renderPanel(true);
    await pick('How many managers approve leave', /^2 managers/);
    await pick('Step after HR', 'A second HR admin');
    expect(
      screen.getByText(
        'New leave requests go to the line manager, then their manager, then HR, then a second HR admin.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(saveSettings).toHaveBeenCalledWith({
        managerLevels: 2,
        secondStep: 'hr',
        administratorId: undefined,
      }),
    );
    await settle();
  });

  it('asks for the administrator before saving a named step', async () => {
    renderPanel(true);
    await pick('How many managers approve leave', /^3 managers/);
    await pick('Step after HR', 'An administrator you choose');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText('Choose an administrator.'),
    ).toBeInTheDocument();
    expect(saveSettings).not.toHaveBeenCalled();

    await pick('Administrator', 'Kemi Bello');
    expect(
      screen.getByText(
        'New leave requests go to the line manager, then their manager, then the manager above them, then HR, then Kemi Bello.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(saveSettings).toHaveBeenCalledWith({
        managerLevels: 3,
        secondStep: 'administrator',
        administratorId: 'admin-kemi',
      }),
    );
    await settle();
  });

  it('says so in words when the administrator is not in this company', async () => {
    saveSettings.mockRejectedValue(refused(404, 'administrator not found'));
    getSettings.mockResolvedValue(
      settings({
        secondStep: 'administrator',
        secondStepAdministrator: {
          id: 'admin-other',
          firstname: 'Sola',
          lastname: 'Elsewhere',
        },
      }),
    );
    renderPanel(true);
    // the saved one stays in the list
    await waitFor(() => expect(chosen('Administrator')).toBe('Sola Elsewhere'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(
      await screen.findByText(
        'That administrator is no longer in your organisation. Choose another one.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/administrator not found/)).toBeNull();
  });

  it('shows a load error in words, and tries again', async () => {
    getSettings.mockRejectedValueOnce(refused(500, 'boom'));
    renderPanel(true);

    expect(
      await screen.findByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('boom')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByText(
        'New leave requests go to the line manager, then HR.',
      ),
    ).toBeInTheDocument();
    await settle();
  });

  it('only shows the route to someone who cannot change employees', async () => {
    getSettings.mockResolvedValue(
      settings({ managerLevels: 2, secondStep: 'hr' }),
    );
    renderPanel(false, hrWith('read'));

    expect(
      await screen.findByText(
        'New leave requests go to the line manager, then their manager, then HR, then a second HR admin.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Only an admin who can change employee records can change this.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(() => dropdown('How many managers approve leave')).toThrow();
    // not allowed to list administrators, so never asked
    expect(getAdministrators).not.toHaveBeenCalled();
  });

  it('keeps the saved administrator for an HR admin who cannot list them', async () => {
    getSettings.mockResolvedValue(
      settings({
        secondStep: 'administrator',
        secondStepAdministrator: {
          id: 'admin-kemi',
          firstname: 'Kemi',
          lastname: 'Bello',
        },
      }),
    );
    renderPanel(true, hrWith('write'));

    await waitFor(() => expect(chosen('Administrator')).toBe('Kemi Bello'));
    expect(
      screen.getByText(
        'To choose someone else, you need to be able to see administrators.',
      ),
    ).toBeInTheDocument();
    expect(getAdministrators).not.toHaveBeenCalled();
  });
});
