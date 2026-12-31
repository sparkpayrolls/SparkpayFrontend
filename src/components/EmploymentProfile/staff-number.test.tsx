import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { EmploymentProfile } from 'src/api/types';
import { EmploymentProfileForm } from './employment-profile-modal.component';

jest.mock('src/api', () => ({
  $api: {
    employmentProfile: {
      getProfile: jest.fn(),
      createProfile: jest.fn(),
      updateProfile: jest.fn(),
    },
  },
}));
jest.mock('./employee-select.component', () => ({
  EmployeeSelect: ({
    label,
    onChange,
  }: {
    label: string;
    onChange(_id: string): void;
  }) => (
    <button type="button" onClick={() => onChange('employee-1')}>
      {label}
    </button>
  ),
}));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn() } }));

const api = $api.employmentProfile as unknown as Record<string, jest.Mock>;

const profile: EmploymentProfile = {
  id: 'profile-ada',
  employee: {
    id: 'employee-ada',
    firstname: 'Ada',
    lastname: 'Obi',
    email: null,
  },
  jobTitle: 'Designer',
  department: null,
  manager: null,
  location: null,
  startDate: null,
  employmentType: null,
};

const refused = (status: number, message: string) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);

const staffBox = () => screen.getByLabelText(/^Staff number/);
const save = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('Staff number on the job details form (M06-11)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    api.updateProfile.mockResolvedValue(profile);
    api.createProfile.mockResolvedValue(profile);
  });

  it('reads it from the one profile and sends it trimmed', async () => {
    api.getProfile.mockResolvedValue({ ...profile, staffNumber: 'SP-001' });
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    await waitFor(() => expect(staffBox()).toHaveValue('SP-001'));
    expect(staffBox()).toHaveAttribute('maxlength', '30');
    fireEvent.change(staffBox(), { target: { value: '  SP-002 ' } });
    save();

    await waitFor(() =>
      expect(api.updateProfile).toHaveBeenCalledWith(
        'profile-ada',
        expect.objectContaining({ staffNumber: 'SP-002' }),
      ),
    );
  });

  it('clears it with null when emptied', async () => {
    api.getProfile.mockResolvedValue({ ...profile, staffNumber: 'SP-001' });
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    await waitFor(() => expect(staffBox()).toHaveValue('SP-001'));
    fireEvent.change(staffBox(), { target: { value: '   ' } });
    save();

    await waitFor(() =>
      expect(api.updateProfile).toHaveBeenCalledWith(
        'profile-ada',
        expect.objectContaining({ staffNumber: null }),
      ),
    );
  });

  it('shows the server plain clash message', async () => {
    api.getProfile.mockResolvedValue({ ...profile, staffNumber: null });
    api.updateProfile.mockRejectedValue(
      refused(
        409,
        'another employee in this company already has this staff number',
      ),
    );
    const onDone = jest.fn();
    render(<EmploymentProfileForm profile={profile} onDone={onDone} />);
    await waitFor(() => expect(staffBox()).toBeEnabled());
    fireEvent.change(staffBox(), { target: { value: 'SP-001' } });
    save();

    const message = await screen.findByText(
      'Another employee in this company already has this staff number.',
    );
    expect(onDone).not.toHaveBeenCalled();
    // review fix: the box's own error, under the box, and focus goes to it
    expect(message).toHaveAttribute('id', 'profile_staff_number_error');
    expect(staffBox()).toHaveAttribute('aria-invalid', 'true');
    expect(staffBox()).toHaveAttribute(
      'aria-describedby',
      'profile_staff_number_error',
    );
    expect(staffBox()).toHaveFocus();
    expect(
      staffBox().compareDocumentPosition(message) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      message.compareDocumentPosition(
        screen.getByRole('button', { name: 'Line manager' }),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // said once, by the box, not again at the bottom of the form
    expect(
      screen.getAllByText(
        'Another employee in this company already has this staff number.',
      ),
    ).toHaveLength(1);
  });

  it('clears the box error once the staff number is changed', async () => {
    api.getProfile.mockResolvedValue({ ...profile, staffNumber: null });
    api.updateProfile.mockRejectedValue(
      refused(
        409,
        'another employee in this company already has this staff number',
      ),
    );
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    await waitFor(() => expect(staffBox()).toBeEnabled());
    fireEvent.change(staffBox(), { target: { value: 'SP-001' } });
    save();
    await screen.findByText(/already has this staff number/);
    fireEvent.change(staffBox(), { target: { value: 'SP-002' } });

    expect(
      screen.queryByText(/already has this staff number/),
    ).not.toBeInTheDocument();
    expect(staffBox()).not.toHaveAttribute('aria-invalid', 'true');
  });

  it('keeps other conflicts at the bottom of the form', async () => {
    api.getProfile.mockResolvedValue({ ...profile, staffNumber: null });
    api.updateProfile.mockRejectedValue(
      refused(409, 'this employee already has a profile'),
    );
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    await waitFor(() => expect(staffBox()).toBeEnabled());
    save();

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(staffBox()).not.toHaveAttribute('aria-invalid', 'true');
    expect(staffBox()).not.toHaveFocus();
  });

  it('never shows a raw server error', async () => {
    api.getProfile.mockResolvedValue({ ...profile, staffNumber: null });
    api.updateProfile.mockRejectedValue(
      refused(500, 'E11000 duplicate key error collection'),
    );
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    await waitFor(() => expect(staffBox()).toBeEnabled());
    save();

    const alert = await screen.findByRole('alert');
    expect(alert).not.toHaveTextContent('E11000');
    expect(alert).toHaveTextContent('We could not save the details');
  });

  it('is hidden and never sent when an older server leaves it out', async () => {
    api.getProfile.mockResolvedValue({ ...profile });
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    await waitFor(() =>
      expect(screen.queryByLabelText(/^Staff number/)).not.toBeInTheDocument(),
    );
    save();

    await waitFor(() => expect(api.updateProfile).toHaveBeenCalled());
    expect(api.updateProfile.mock.calls[0][1]).not.toHaveProperty(
      'staffNumber',
    );
  });

  it('is not sent while the one profile could not be read', async () => {
    api.getProfile.mockRejectedValue(refused(500, 'boom'));
    render(<EmploymentProfileForm profile={profile} onDone={jest.fn()} />);
    expect(staffBox()).toBeDisabled();
    save();

    await waitFor(() => expect(api.updateProfile).toHaveBeenCalled());
    expect(api.updateProfile.mock.calls[0][1]).not.toHaveProperty(
      'staffNumber',
    );
  });

  it('is sent on a new profile only when filled in', async () => {
    const { unmount } = render(<EmploymentProfileForm onDone={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Employee' }));
    save();
    await waitFor(() => expect(api.createProfile).toHaveBeenCalled());
    expect(api.createProfile.mock.calls[0][1]).not.toHaveProperty(
      'staffNumber',
    );
    unmount();

    render(<EmploymentProfileForm onDone={jest.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Employee' }));
    fireEvent.change(staffBox(), { target: { value: 'SP-009' } });
    save();
    await waitFor(() =>
      expect(api.createProfile).toHaveBeenLastCalledWith(
        'employee-1',
        expect.objectContaining({ staffNumber: 'SP-009' }),
      ),
    );
    expect(api.getProfile).not.toHaveBeenCalled();
  });
});
