import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { EmployeeAddForm } from './employee-add.form';

jest.mock('src/api', () => ({
  $api: { employee: { findEmployeeByEmail: jest.fn() } },
}));

const find = $api.employee.findEmployeeByEmail as jest.Mock;

describe('EmployeeAddForm, when editing', () => {
  const onSubmit = jest.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    jest.clearAllMocks();
    find.mockRejectedValue(new Error('not found'));
    render(
      <EmployeeAddForm
        initialValues={{
          firstname: 'Ada',
          lastname: 'Obi',
          email: 'ada@old.test',
          salary: '250000',
          phoneNumber: '',
        }}
        currency="₦"
        onSubmit={onSubmit}
      />,
    );
  });

  // leaves the field too, as clicking the button does
  const type = (label: string, value: string) => {
    const box = screen.getByPlaceholderText(label);
    fireEvent.change(box, { target: { value } });
    fireEvent.blur(box);
  };
  const save = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Save Details' }));

  it('saves a new email on the first click', async () => {
    type('Email Address', 'ada@new.test');
    save();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0].email).toBe('ada@new.test');
  });

  it('says so when someone else has the email, and does not save', async () => {
    find.mockResolvedValue({ id: 'someone' });
    type('Email Address', 'taken@new.test');
    save();

    expect(
      await screen.findByText('Employee with email already exists.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not call the employee’s own email taken', async () => {
    find.mockResolvedValue({ id: 'ada' });
    type('Email Address', 'ada@old.test');
    type('First Name', 'Adaeze');
    save();

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(find).not.toHaveBeenCalled();
  });
});
