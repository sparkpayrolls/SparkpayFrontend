import { fireEvent, render, screen } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { config } from 'src/helpers/config';
import { PersonalDetailsSection } from './personal-details.component';

jest.mock('src/api', () => ({
  $api: { profile: { getPersonalDetails: jest.fn() } },
}));

const get = $api.profile.getPersonalDetails as jest.Mock;

describe('Personal details of an employee (M06-01)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_PROFILES: 'true' });
    get.mockResolvedValue({
      address: null,
      nextOfKin: [
        { name: 'Bola Ade', relationship: 'Brother', phone: '08031234567' },
      ],
      emergencyContact: {
        name: 'Chioma Obi',
        relationship: 'Sister',
        phone: '08031112222',
      },
    });
  });

  afterAll(() => config.setEnv({}));

  it('is not there while the switch is off', () => {
    config.setEnv({});
    const { container } = render(<PersonalDetailsSection employeeId="e-1" />);

    expect(container).toBeEmptyDOMElement();
  });

  it('asks for them only when somebody wants to look', async () => {
    render(<PersonalDetailsSection employeeId="e-1" />);
    expect(get).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );

    expect(
      await screen.findByText('Chioma Obi (Sister), 08031112222'),
    ).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('e-1');
    expect(
      screen.getByText('Bola Ade (Brother), 08031234567'),
    ).toBeInTheDocument();
    expect(screen.getByText('Not added yet')).toBeInTheDocument();
  });

  it('clears them for the next employee', async () => {
    const { rerender } = render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );
    await screen.findByText(/Chioma Obi/);
    rerender(<PersonalDetailsSection employeeId="e-2" />);

    expect(screen.queryByText(/Chioma Obi/)).not.toBeInTheDocument();
  });

  it('says so when they do not load', async () => {
    get.mockRejectedValue(new HttpError('Not found', 404, {}));
    render(<PersonalDetailsSection employeeId="e-1" />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Show personal details' }),
    );

    expect(
      await screen.findByText('Personal details not loaded'),
    ).toBeInTheDocument();
  });
});
