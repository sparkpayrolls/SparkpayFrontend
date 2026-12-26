import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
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

  it('says why on the form and stays on the page when the link is refused', async () => {
    resetPassword.mockRejectedValue({
      isAxiosError: true,
      message: 'Request failed with status code 400',
      response: { status: 400, data: { message: 'reset token expired' } },
      config: { url: '/auth/reset-password', method: 'put' },
    });
    const { container } = renderWithStore(<ResetPassword />);

    fillAndSubmit(container);

    expect(
      await screen.findByText('This link has expired. Request a new one.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Password not changed');
    expect(screen.queryByText(/status code|token/)).not.toBeInTheDocument();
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
