import { fireEvent, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator } from 'src/api/types';
import { config } from 'src/helpers/config';
import { renderWithStore } from '../../../test/render-with-store';
import { DirectorySetting } from './directory-setting.component';

jest.mock('src/api', () => ({
  $api: { directory: { getSetting: jest.fn(), setHidden: jest.fn() } },
}));

const getSetting = $api.directory.getSetting as jest.Mock;
const setHidden = $api.directory.setHidden as jest.Mock;
const show = (level: 'read' | 'write' = 'write') =>
  renderWithStore(<DirectorySetting employeeId="employee-1" />, {
    administrator: {
      id: 'admin-1',
      isRoot: false,
      role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
    } as unknown as Administrator,
  });

describe('Hiding an employee from the directory (M11-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_PEOPLE: 'true' });
    getSetting.mockResolvedValue({ hidden: false });
  });

  afterAll(() => config.setEnv({}));

  it('asks for nothing while the website switch is off', () => {
    config.setEnv({});
    show();

    expect(getSetting).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('is not there when the company does not have the directory', async () => {
    getSetting.mockRejectedValue(new HttpError('Not found', 404, {}));
    show();

    await waitFor(() => expect(getSetting).toHaveBeenCalled());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('hides someone', async () => {
    setHidden.mockResolvedValue({ hidden: true });
    show();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Hide from the directory' }),
    );

    expect(
      await screen.findByText(/Hidden from the staff directory/),
    ).toBeInTheDocument();
    expect(setHidden).toHaveBeenCalledWith('employee-1', true);
  });

  it('says so when it was not saved', async () => {
    setHidden.mockRejectedValue(new HttpError('E11000', 500, {}));
    show();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Hide from the directory' }),
    );

    expect(
      await screen.findByText('Directory setting not saved'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Shown in the staff directory/)).toBeInTheDocument();
  });

  it('is only to read for someone who cannot change employees', async () => {
    show('read');

    expect(
      await screen.findByText(/Shown in the staff directory/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
