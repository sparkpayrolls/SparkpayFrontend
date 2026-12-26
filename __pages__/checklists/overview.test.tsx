import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { NextPage } from 'next';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import { notifyError } from 'src/helpers/errors/notify-error';
import ExitOverview from '../../pages/employees/exits/overview';
import OnboardingOverview from '../../pages/employees/onboarding/overview';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    exit: { getOverview: jest.fn() },
    onboarding: { getOverview: jest.fn() },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));

const exits = $api.exit.getOverview as jest.Mock;
const hires = $api.onboarding.getOverview as jest.Mock;
const refused = (status: number) =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message: 'E11000' } },
  } as never);
const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const administrator = {
  id: 'admin-1',
  // sees the whole menu
  isRoot: true,
  user,
  role: { name: 'Owner', permissions: [] },
} as unknown as Administrator;

const nothing = { people: 0, soon: 0, latePeople: 0, lateSteps: 0, late: [] };
const step = {
  checklistId: 'one',
  name: 'Tobi Test',
  title: 'Return laptop',
  dueDate: '2027-03-11',
};
const show = (Page: NextPage) => {
  (useRouter as jest.Mock).mockReturnValue({
    pathname: '/employees/exits/overview',
    asPath: '/employees/exits/overview',
    query: {},
    push: jest.fn(),
    replace: jest.fn(),
    events: { on: jest.fn(), off: jest.fn() },
  });

  return renderWithStore(<Page />, { user, administrator });
};
const figure = (name: string) =>
  screen.getByText(name, { selector: 'dt' }).nextElementSibling?.textContent;

describe('Onboarding and exit overviews (M07-12)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({
      NEXT_PUBLIC_FEATURE_EXITS: 'true',
      NEXT_PUBLIC_FEATURE_ONBOARDING: 'true',
    });
  });
  afterEach(() => config.setEnv({}));

  it('shows who is leaving, and who each late step waits for', async () => {
    exits.mockResolvedValue({
      people: 7,
      soon: 3,
      latePeople: 1,
      lateSteps: 2,
      late: [
        { ...step, waitingFor: { kind: 'manager', name: 'Musa Test' } },
        // someone whose record has gone
        { ...step, waitingFor: { kind: 'administrator', name: '' } },
      ],
    });
    show(ExitOverview);
    const [link] = await screen.findAllByRole('link', { name: 'Tobi Test' });
    const row = link.closest('tr') as HTMLElement;

    expect(link).toHaveAttribute('href', '/employees/exits/one');
    expect(within(row).getByText('Return laptop')).toBeInTheDocument();
    expect(within(row).getByText('March 11, 2027')).toBeInTheDocument();
    expect(
      within(row).getByText('Musa Test, line manager'),
    ).toBeInTheDocument();
    expect(screen.getByText('administrator')).toBeInTheDocument();
    expect(figure('Leavers with steps to do')).toBe('7');
    expect(figure('Leaving in 30 days')).toBe('3');
    expect(figure('People with late steps')).toBe('1');
    expect(figure('Late steps')).toBe('2');
    expect(
      within(screen.getByRole('navigation', { name: 'Leaving' })).getByRole(
        'link',
        { name: 'Overview' },
      ),
    ).toHaveAttribute('aria-current', 'page');
    // only the main Overview page lights up Overview in the menu
    expect(
      document.querySelectorAll('.dashboard-navigation__link.active'),
    ).toHaveLength(1);
  });

  it('shows new hires, and says when the list is cut short', async () => {
    hires.mockResolvedValue({
      ...nothing,
      people: 90,
      lateSteps: 130,
      late: [
        { ...step, waitingFor: 'employee' },
        { ...step, checklistId: 'two', waitingFor: 'company' },
      ],
    });
    show(OnboardingOverview);

    expect(await screen.findByText('New hire')).toBeInTheDocument();
    expect(screen.getByText('HR')).toBeInTheDocument();
    expect(screen.getByText('The 2 oldest of 130')).toBeInTheDocument();
    expect(
      screen.getAllByRole('link', { name: 'Tobi Test' })[1],
    ).toHaveAttribute('href', '/employees/onboarding/two');
  });

  it('says so when nothing is late', async () => {
    hires.mockResolvedValue(nothing);
    show(OnboardingOverview);

    expect(await screen.findByText('Nothing is late.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('can be tried again when it fails', async () => {
    exits.mockRejectedValueOnce(refused(500)).mockResolvedValue(nothing);
    show(ExitOverview);
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Nothing is late.')).toBeInTheDocument();
    expect(notifyError).toHaveBeenCalledTimes(1);
  });

  it('is off without the switch here, or on the server', async () => {
    exits.mockRejectedValue(refused(404));
    const { unmount } = show(ExitOverview);
    await waitFor(() =>
      expect(screen.queryByText('People leaving')).not.toBeInTheDocument(),
    );
    expect(notifyError).not.toHaveBeenCalled();
    unmount();

    config.setEnv({});
    show(OnboardingOverview);
    expect(hires).not.toHaveBeenCalled();
  });
});
