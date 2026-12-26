import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, TimeSettings, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import TimeTrackingPage from '../../pages/time-tracking';
import SettingsPage from '../../pages/time-tracking/settings';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    timeTracking: {
      getProjects: jest.fn(),
      addProject: jest.fn(),
      updateProject: jest.fn(),
      getSettings: jest.fn(),
      saveSettings: jest.fn(),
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
const withLevel = (level: 'read' | 'write') =>
  ({
    id: 'admin-1',
    isRoot: false,
    user,
    role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
  }) as unknown as Administrator;

const website = {
  id: 'project-1',
  name: 'Website',
  client: 'Acme',
  billable: true,
  archived: false,
};
const old = {
  id: 'project-2',
  name: 'Old work',
  client: '',
  billable: false,
  archived: true,
};
const settings: TimeSettings = {
  reminderHours: 10,
  stopHours: 14,
  requireName: false,
  requireProject: false,
  tags: ['Calls'],
  groups: [{ id: 'group-1', name: 'Drivers', mode: 'both' }],
};

const show = (
  Page: typeof TimeTrackingPage,
  level: 'read' | 'write' = 'write',
) => renderWithStore(<Page />, { user, administrator: withLevel(level) });
const write = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('Time tracking (M05-07)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_TIME_TRACKING: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/time-tracking',
      asPath: '/time-tracking',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getProjects.mockResolvedValue([website, old]);
    api.getSettings.mockResolvedValue(settings);
  });
  afterAll(() => config.setEnv({}));

  describe('projects', () => {
    it('lists projects, with archived ones only when asked', async () => {
      show(TimeTrackingPage);
      expect(await screen.findByText('Website')).toBeInTheDocument();
      expect(screen.queryByText(/Old work/)).not.toBeInTheDocument();
      fireEvent.click(screen.getByLabelText('Show archived projects (1)'));

      expect(screen.getByText('Old work (archived)')).toBeInTheDocument();
    });

    it('adds a project', async () => {
      api.addProject.mockResolvedValue(website);
      show(TimeTrackingPage);
      await screen.findByText('Website');
      fireEvent.click(screen.getByText('Add project'));
      write('Project name', ' Payroll ');
      write('Client (optional)', 'Acme');
      fireEvent.click(screen.getByLabelText('This work is billable'));
      fireEvent.click(screen.getByText('Save'));

      await waitFor(() =>
        expect(api.addProject).toHaveBeenCalledWith({
          name: 'Payroll',
          client: 'Acme',
          billable: true,
        }),
      );
      await waitFor(() =>
        expect(screen.queryByText('Add a project')).not.toBeInTheDocument(),
      );
      expect(api.getProjects).toHaveBeenCalledTimes(2);
    });

    it('keeps the form and explains when a name is taken', async () => {
      api.updateProject.mockRejectedValue(
        refused(
          409,
          'you already have a project with this name for this client',
        ),
      );
      show(TimeTrackingPage);
      fireEvent.click(await screen.findByLabelText('Change Website'));
      write('Project name', 'Old work');
      fireEvent.click(screen.getByText('Save'));

      expect(
        await screen.findByText(/^You already have a project with this name/),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Project name')).toHaveValue('Old work');
    });

    it('archives a project', async () => {
      api.updateProject.mockResolvedValue({ ...website, archived: true });
      show(TimeTrackingPage);
      fireEvent.click(await screen.findByLabelText('Archive Website'));

      await waitFor(() =>
        expect(api.updateProject).toHaveBeenCalledWith('project-1', {
          archived: true,
        }),
      );
      await waitFor(() => expect(api.getProjects).toHaveBeenCalledTimes(2));
    });

    it('is read-only for someone who cannot change staff records', async () => {
      show(TimeTrackingPage, 'read');
      await screen.findByText('Website');

      expect(screen.queryByText('Add project')).not.toBeInTheDocument();
      expect(screen.queryByText('Archive')).not.toBeInTheDocument();
    });

    it('says when loading failed, and tries again', async () => {
      api.getProjects.mockRejectedValueOnce(refused(500));
      show(TimeTrackingPage);
      expect(
        await screen.findByText('We could not load the projects.'),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByText('Try again'));

      expect(await screen.findByText('Website')).toBeInTheDocument();
    });

    it('is not available when either switch is off', async () => {
      api.getProjects.mockRejectedValue(refused(404));
      const { unmount } = show(TimeTrackingPage);
      expect(
        await screen.findByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
      unmount();

      api.getProjects.mockClear();
      config.setEnv({});
      show(TimeTrackingPage);
      expect(
        screen.getByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(api.getProjects).not.toHaveBeenCalled();
    });
  });

  describe('settings', () => {
    it('saves limits, required fields, tags and what a group uses', async () => {
      api.saveSettings.mockResolvedValue(settings);
      show(SettingsPage);
      await screen.findByText('Drivers');
      write('Stop a timer that has run for', '12');
      fireEvent.click(screen.getByLabelText('A project'));
      write('New tag', 'Travel');
      fireEvent.keyDown(screen.getByLabelText('New tag'), { key: 'Enter' });
      // the same tag in capitals is not added twice
      write('New tag', 'TRAVEL');
      fireEvent.click(screen.getByText('Add tag'));
      fireEvent.click(screen.getByLabelText('Remove Calls'));
      write('Drivers', 'clock_in');
      fireEvent.click(screen.getByText('Save'));

      await waitFor(() =>
        expect(api.saveSettings).toHaveBeenCalledWith({
          reminderHours: 10,
          stopHours: 12,
          requireName: false,
          requireProject: true,
          tags: ['Travel'],
          groupModes: [{ group: 'group-1', mode: 'clock_in' }],
        }),
      );
      expect(api.saveSettings).toHaveBeenCalledTimes(1);
    });

    it('explains limits in the wrong order', async () => {
      api.saveSettings.mockRejectedValue(
        refused(400, 'the reminder must come before the timer stops'),
      );
      show(SettingsPage);
      fireEvent.click(await screen.findByText('Save'));

      expect(
        await screen.findByText(
          'The reminder must come before the timer is stopped.',
        ),
      ).toBeInTheDocument();
    });

    it('cannot be changed by someone who may only read', async () => {
      show(SettingsPage, 'read');

      expect(await screen.findByLabelText('Drivers')).toBeDisabled();
      expect(screen.queryByText('Save')).not.toBeInTheDocument();
    });
  });
});
