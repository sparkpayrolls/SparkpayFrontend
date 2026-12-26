import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { User } from 'src/api/types';
import ResetPassword from '../../pages/reset-password';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({ $api: { auth: { resetPassword: jest.fn() } } }));
jest.mock('src/helpers/hooks/use-tawkto', () => ({ useTawkto: jest.fn() }));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

const resetPassword = $api.auth.resetPassword as jest.Mock;

describe('Reset password page', () => {
  const replace = jest.fn();

  const fillAndSubmit = (container: HTMLElement) => {
    ['password', 'confirmPassword'].forEach((name) => {
      const input = container.querySelector(`input[name="${name}"]`);
      fireEvent.change(input as Element, { target: { value: 'new-secret' } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      query: { code: 'reset-code' },
      replace,
    });
  });

  it('sends the code from the link, then goes to login', async () => {
    resetPassword.mockResolvedValue(undefined);
    const { container } = renderWithStore(<ResetPassword />);

    fillAndSubmit(container);

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/login'));
    expect(resetPassword).toHaveBeenCalledWith('reset-code', 'new-secret');
  });

  it('shows the error and stays on the page when the code is refused', async () => {
    resetPassword.mockRejectedValue(new Error('invalid code'));
    const { container } = renderWithStore(<ResetPassword />);

    fillAndSubmit(container);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('invalid code'));
    expect(replace).not.toHaveBeenCalled();
  });

  it('sends nothing when the form is empty', async () => {
    renderWithStore(<ResetPassword />);

    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));

    expect(await screen.findByText('Password is Required')).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('sends someone already signed in to the home page', () => {
    renderWithStore(<ResetPassword />, { user: { id: 'user-1' } as User });

    expect(replace).toHaveBeenCalledWith('/');
  });
});
