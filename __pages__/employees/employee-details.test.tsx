import { screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { Administrator, User } from 'src/api/types';
import EmployeeDetails from '../../pages/employees/[id]';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: { employee: { getSingleEmployee: jest.fn() } },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const getSingleEmployee = $api.employee.getSingleEmployee as jest.Mock;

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
  } as unknown as Administrator);

describe('Employee details page', () => {
  const replace = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    getSingleEmployee.mockResolvedValue({
      id: 'employee-1',
      firstname: 'Bola',
      lastname: 'Example',
      email: 'bola@example.com',
      salary: 100000,
      groups: [],
      createdAt: '2026-01-05T00:00:00.000Z',
    });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/employees/[id]',
      asPath: '/employees/employee-1',
      query: { id: 'employee-1' },
      replace,
    });
  });

  it('loads the employee named in the address', async () => {
    renderWithStore(<EmployeeDetails />, {
      user,
      administrator: administratorWith('write'),
    });

    expect(await screen.findByText('bola@example.com')).toBeInTheDocument();
    expect(getSingleEmployee).toHaveBeenCalledWith('employee-1');
    expect(screen.getByRole('button', { name: 'Edit Details' })).toBeVisible();
  });

  it('hides the edit button from someone who can only read', async () => {
    renderWithStore(<EmployeeDetails />, {
      user,
      administrator: administratorWith('read'),
    });

    expect(await screen.findByText('bola@example.com')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Details' })).toBeNull();
  });

  it('sends a signed-out visitor to login and loads nothing', async () => {
    renderWithStore(<EmployeeDetails />);

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(expect.stringMatching(/^\/login\?/)),
    );
    expect(getSingleEmployee).not.toHaveBeenCalled();
  });
});
