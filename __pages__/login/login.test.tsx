import { fireEvent, screen, waitFor } from '@testing-library/react';
import Cookies from 'js-cookie';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { leaveTo } from 'src/helpers/leave-to';
import Login from '../../pages/login';
import LogOut from '../../pages/logout';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    auth: { login: jest.fn() },
    company: { getCompanies: jest.fn(), getCurrentCompany: jest.fn() },
    session: { getWorkspaces: jest.fn(), openEmployeeApp: jest.fn() },
    registerInterceptors: jest.fn(),
  },
}));
jest.mock('src/helpers/leave-to', () => ({ leaveTo: jest.fn() }));
jest.mock('src/helpers/hooks/use-tawkto', () => ({ useTawkto: jest.fn() }));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/redux/store', () => ({
  persistor: { flush: jest.fn().mockResolvedValue(undefined) },
}));

const getWorkspaces = $api.session.getWorkspaces as jest.Mock;
const openEmployeeApp = $api.session.openEmployeeApp as jest.Mock;
const replace = jest.fn();
const user = { id: 'user-1', firstname: 'Ada', emailVerified: true } as User;
const acme = {
  id: 'admin-1',
  selected: true,
  company: { id: 'c1', name: 'Acme Ltd' },
};
const job = (id: string, name: string) => ({
  id,
  status: 'active',
  company: { id: `${id}-c`, name },
});
const challenge = 'c'.repeat(43);
const refused = (status: number) => ({
  isAxiosError: true,
  message: `Request failed with status code ${status}`,
  response: { status, data: { message: 'nope' } },
  config: { url: '/me/workspaces', method: 'get' },
});

const at = (query: Record<string, string>) =>
  (useRouter as jest.Mock).mockReturnValue({ isReady: true, query, replace });
const switchOn = () =>
  config.setEnv({
    NEXT_PUBLIC_FEATURE_SHARED_LOGIN: 'true',
    NEXT_PUBLIC_EMPLOYEE_APP_URL: 'https://me.example',
  });

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  at({});
  switchOn();
});
afterEach(() => config.setEnv({}));

describe('Shared login page (L-03)', () => {
  it('logs in, then opens the dashboard for an employer', async () => {
    getWorkspaces.mockResolvedValue({ employer: [acme], employee: [] });
    ($api.auth.login as jest.Mock).mockResolvedValue({
      user,
      accessToken: 'a',
      refreshToken: 'r',
    });
    const { container } = renderWithStore(<Login />);
    const type = (name: string, value: string) =>
      fireEvent.change(
        container.querySelector(`input[name="${name}"]`) as Element,
        { target: { value } },
      );
    type('email', 'ada@example.com');
    type('password', 'secret-1');
    fireEvent.click(screen.getByRole('button', { name: 'Log In' }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith('/overview'));
    expect(leaveTo).not.toHaveBeenCalled();
  });

  it('starts the employee app for someone who is only an employee', async () => {
    at({ goto: '/payroll' });
    getWorkspaces.mockResolvedValue({
      employer: [],
      employee: [job('j1', 'Acme Ltd')],
    });
    renderWithStore(<Login />, { user });

    await waitFor(() =>
      expect(leaveTo).toHaveBeenCalledWith('https://me.example/session/start', {
        replace: true,
      }),
    );
    expect(replace).not.toHaveBeenCalled();
  });

  it('asks someone who is both, and remembers on this device', async () => {
    getWorkspaces.mockResolvedValue({
      employer: [acme],
      employee: [job('j1', 'Beta Ltd')],
    });
    const { unmount } = renderWithStore(<Login />, { user });

    expect(
      await screen.findByRole('button', { name: /My pay and leave Beta Ltd/ }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Manage Acme Ltd/ }));
    expect(replace).toHaveBeenCalledWith('/overview');
    unmount();
    replace.mockClear();

    renderWithStore(<Login />, { user });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/overview'));
  });

  it('hands over to the employee app with the job they picked', async () => {
    at({ app: 'employee', challenge });
    getWorkspaces.mockResolvedValue({
      employer: [acme],
      employee: [job('j1', 'Acme Ltd'), job('j2', 'Beta Ltd')],
    });
    openEmployeeApp.mockResolvedValue('https://me.example/session#code=x');
    renderWithStore(<Login />, { user });

    fireEvent.click(await screen.findByRole('button', { name: /Beta Ltd/ }));

    await waitFor(() =>
      expect(leaveTo).toHaveBeenCalledWith(
        'https://me.example/session#code=x',
        { replace: true },
      ),
    );
    expect(openEmployeeApp).toHaveBeenCalledWith(challenge, 'j2');
    expect(openEmployeeApp).toHaveBeenCalledTimes(1);
  });

  it('says so when the employee app cannot be opened, and tries again', async () => {
    at({ app: 'employee', challenge });
    getWorkspaces.mockResolvedValue({
      employer: [],
      employee: [job('j1', 'Acme Ltd')],
    });
    openEmployeeApp.mockRejectedValueOnce(refused(404));
    openEmployeeApp.mockResolvedValue('https://me.example/session#code=x');
    renderWithStore(<Login />, { user });

    expect(
      await screen.findByText(/My pay and leave is not available right now/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(leaveTo).toHaveBeenCalled());
  });

  it('explains what to do when the account has no company', async () => {
    getWorkspaces.mockResolvedValue({ employer: [], employee: [] });
    renderWithStore(<Login />, { user });

    expect(
      await screen.findByText(/not linked to a company yet/),
    ).toBeInTheDocument();
  });

  it('opens the dashboard as before when the server has it off', async () => {
    getWorkspaces.mockRejectedValue(refused(404));
    renderWithStore(<Login />, { user });
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/overview'));
  });

  it('works as before with the switch off, but never leaves the website', () => {
    config.setEnv({});
    at({ goto: '/payroll' });
    renderWithStore(<Login />, { user });
    expect(replace).toHaveBeenLastCalledWith('/payroll');

    at({ goto: 'https://evil.example' });
    renderWithStore(<Login />, { user });
    expect(replace).toHaveBeenLastCalledWith('/overview');
    expect(getWorkspaces).not.toHaveBeenCalled();
  });
});

describe('Log out page', () => {
  const signedIn = () => {
    Cookies.set('auth_token', 'a');
    Cookies.set('auth_details', '{"refreshToken":"r"}');
    return renderWithStore(<LogOut />, { user });
  };

  it('clears the whole session, then visits the employee app', async () => {
    const { store } = signedIn();
    await waitFor(() =>
      expect(leaveTo).toHaveBeenCalledWith('https://me.example/logout?last=1', {
        replace: true,
      }),
    );
    expect(Cookies.get('auth_token')).toBeUndefined();
    expect(Cookies.get('auth_details')).toBeUndefined();
    expect(store.getState().user).toBeNull();
  });

  it.each([
    ['the employee app sent them', { last: '1' }, true],
    ['the switch is off', {}, false],
  ])('goes to login when %s', async (_why, query, on) => {
    at(query as Record<string, string>);
    if (!on) config.setEnv({});
    signedIn();
    await waitFor(() =>
      expect(leaveTo).toHaveBeenCalledWith('/login', { replace: true }),
    );
  });
});
