import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, StaffFeature, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import EmployeesSeePage from '../../pages/hr-suite/employees-see';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    staffView: { getFeatures: jest.fn(), setAudience: jest.fn() },
    employee: { getEmployeeGroups: jest.fn() },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getFeatures = $api.staffView.getFeatures as jest.Mock;
const setAudience = $api.staffView.setAudience as jest.Mock;
const getGroups = $api.employee.getEmployeeGroups as jest.Mock;

const features: StaffFeature[] = [
  { feature: 'askHr', audience: 'everyone', groups: [] },
  {
    feature: 'timeTracker',
    audience: 'groups',
    groups: [{ id: 'group-1', name: 'Drivers' }],
  },
];

const show = (level: 'read' | 'write' = 'write') =>
  renderWithStore(<EmployeesSeePage />, {
    user: {
      id: 'user-1',
      firstname: 'Ada',
      lastname: 'Test',
      emailVerified: true,
    } as User,
    administrator: {
      id: 'admin-1',
      isRoot: false,
      company: { id: 'company-1' },
      role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
    } as unknown as Administrator,
  });
const card = async (title: string) =>
  (await screen.findByRole('heading', { name: title })).closest(
    'section',
  ) as HTMLElement;

describe('What employees see (L-05)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_STAFF_VIEW: 'true' });
    getFeatures.mockResolvedValue(features);
    getGroups.mockResolvedValue({
      data: [
        { id: 'group-1', name: 'Drivers', status: 'active' },
        { id: 'group-2', name: 'Office', status: 'active' },
        { id: 'group-3', name: 'Old team', status: 'disabled' },
      ],
    });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/hr-suite/employees-see',
      asPath: '/hr-suite/employees-see',
      query: {},
      replace: jest.fn(),
    });
  });

  afterAll(() => config.setEnv({}));

  it('is hidden and asks for nothing while the switch is off', async () => {
    config.setEnv({});
    show();

    expect(
      await screen.findByText('This page is not available yet.'),
    ).toBeInTheDocument();
    expect(getFeatures).not.toHaveBeenCalled();
  });

  it('shows who sees each open feature', async () => {
    show();
    const askHr = await card('Ask HR');

    expect(within(askHr).getByLabelText('Everyone')).toBeChecked();
    const time = await card('Time Tracking');
    expect(within(time).getByLabelText('Chosen groups')).toBeChecked();
    expect(within(time).getByLabelText('Drivers')).toBeChecked();
    expect(within(time).getByLabelText('Office')).not.toBeChecked();
    expect(within(time).queryByLabelText('Old team')).toBeNull();
  });

  it('hides a feature from everyone', async () => {
    setAudience.mockResolvedValue({
      feature: 'askHr',
      audience: 'off',
      groups: [],
    });
    show();
    const askHr = await card('Ask HR');
    expect(within(askHr).queryByRole('button')).toBeNull();
    fireEvent.click(within(askHr).getByLabelText('Nobody'));
    fireEvent.click(within(askHr).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(setAudience).toHaveBeenCalledWith('askHr', 'off', []),
    );
    await waitFor(() =>
      expect(within(askHr).queryByRole('button')).toBeNull(),
    );
  });

  it('needs a group before it can be only for groups', async () => {
    setAudience.mockResolvedValue({
      feature: 'askHr',
      audience: 'groups',
      groups: [{ id: 'group-2', name: 'Office' }],
    });
    show();
    const askHr = await card('Ask HR');
    fireEvent.click(within(askHr).getByLabelText('Chosen groups'));
    fireEvent.click(within(askHr).getByRole('button', { name: 'Save' }));
    expect(
      within(askHr).getByText('Choose at least one group.'),
    ).toBeInTheDocument();
    expect(setAudience).not.toHaveBeenCalled();

    fireEvent.click(within(askHr).getByLabelText('Office'));
    fireEvent.click(within(askHr).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(setAudience).toHaveBeenCalledWith('askHr', 'groups', ['group-2']),
    );
  });

  it('warns when the chosen groups are gone', async () => {
    getFeatures.mockResolvedValue([
      { feature: 'timeTracker', audience: 'groups', groups: [] },
    ]);
    show();

    expect(await screen.findByText(/nobody sees this now/)).toBeInTheDocument();
  });

  it('keeps the choice on screen when it is not saved', async () => {
    setAudience.mockRejectedValue(new HttpError('E11000', 500, {}));
    show();
    const askHr = await card('Ask HR');
    fireEvent.click(within(askHr).getByLabelText('Nobody'));
    fireEvent.click(within(askHr).getByRole('button', { name: 'Save' }));

    expect(
      await within(askHr).findByText('Choice not saved'),
    ).toBeInTheDocument();
    expect(within(askHr).getByLabelText('Nobody')).toBeChecked();
  });

  it('is only to read for someone who cannot change employees', async () => {
    show('read');
    const askHr = await card('Ask HR');

    expect(within(askHr).getByLabelText('Nobody')).toBeDisabled();
  });
});
