import { fireEvent, screen, waitFor } from '@testing-library/react';
import { openDropdown, setField } from '../../test/dropdown';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, ClaimType, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import SettingsPage from '../../pages/claims/settings';
import ClaimTypesPage from '../../pages/claims/types';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    claims: {
      getTypes: jest.fn(),
      addType: jest.fn(),
      updateType: jest.fn(),
      setTypeArchived: jest.fn(),
      getSettings: jest.fn(),
      saveSettings: jest.fn(),
      getHolidays: jest.fn(),
      addHoliday: jest.fn(),
      removeHoliday: jest.fn(),
    },
    employee: { getEmployees: jest.fn() },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('src/helpers/errors/notify-error', () => ({
  ...jest.requireActual('src/helpers/errors/notify-error'),
  notifyError: jest.fn(),
}));

const api = $api.claims as unknown as Record<string, jest.Mock>;
const refused = (status: number, message = 'E11000') =>
  HttpError.parse({
    isAxiosError: true,
    response: { status, data: { message } },
  } as never);
const user = {
  id: 'user-1',
  firstname: 'Ada',
  lastname: 'Test',
  emailVerified: true,
} as User;
const show = (
  Page: typeof ClaimTypesPage,
  level: 'read' | 'write' = 'write',
) =>
  renderWithStore(<Page />, {
    user,
    administrator: {
      id: 'admin-1',
      isRoot: false,
      user,
      role: {
        name: 'HR',
        permissions: [
          { group: 'Employee', level },
          { group: 'Company', level },
        ],
      },
    } as unknown as Administrator,
  });
const write = (label: string | RegExp, value: string) =>
  setField(label, value);

const everyone = {
  scope: 'all' as const,
  departments: [],
  locations: [],
  employmentTypes: [],
  employeeIds: [],
};
const weekend: ClaimType = {
  id: 'type-1',
  name: 'Weekend overtime',
  basis: 'hourly',
  multiplier: 2,
  rateKobo: null,
  days: 'rest_day',
  taxable: true,
  monthlyCapKobo: 5_000_000,
  appliesTo: everyone,
  status: 'active',
  people: [],
};
const night: ClaimType = {
  ...weekend,
  id: 'type-2',
  name: 'Night allowance',
  basis: 'per_night',
  multiplier: null,
  rateKobo: 300_000,
  days: 'any',
  monthlyCapKobo: null,
  appliesTo: { ...everyone, scope: 'named', employeeIds: ['employee-1'] },
  people: [{ id: 'employee-1', firstname: 'Bola', lastname: 'Ade' }],
  status: 'archived',
};

describe('Claim types and rates (M03-01)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_CLAIMS: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/claims/types',
      asPath: '/claims/types',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getTypes.mockResolvedValue([weekend, night]);
    api.getSettings.mockResolvedValue({ monthlyHours: 160 });
    api.getHolidays.mockResolvedValue([]);
  });
  afterAll(() => config.setEnv({}));

  describe('claim types', () => {
    it('shows what each one pays, with archived ones only when asked', async () => {
      show(ClaimTypesPage);
      expect(
        await screen.findByText('2 times the hourly rate'),
      ).toBeInTheDocument();
      expect(screen.getByText('₦50,000')).toBeInTheDocument();
      expect(screen.queryByText(/Night allowance/)).not.toBeInTheDocument();
      fireEvent.click(
        screen.getByLabelText('Show archived claim types (1)'),
      );

      expect(screen.getByText('₦3,000 a night')).toBeInTheDocument();
      expect(screen.getByText('1 person')).toBeInTheDocument();
    });

    it('adds overtime by the hour', async () => {
      api.addType.mockResolvedValue(weekend);
      show(ClaimTypesPage);
      await screen.findByText('Weekend overtime');
      fireEvent.click(screen.getByText('Add claim type'));
      write('Name', ' Holiday overtime ');
      write('Times the hourly rate', '2.5');
      write('Days it can be claimed for', 'public_holiday');
      write(/^Limit for one person/, '20,000');
      fireEvent.click(screen.getByText('Save'));

      await waitFor(() =>
        expect(api.addType).toHaveBeenCalledWith({
          name: 'Holiday overtime',
          basis: 'hourly',
          multiplier: 2.5,
          days: 'public_holiday',
          // on unless the employer switches it off
          taxable: true,
          monthlyCapKobo: 2_000_000,
          appliesTo: everyone,
        }),
      );
      await waitFor(() => expect(api.getTypes).toHaveBeenCalledTimes(2));
    });

    it('asks for the monthly hours before anything is paid by the hour', async () => {
      api.getTypes.mockResolvedValue([]);
      api.getSettings.mockResolvedValue({ monthlyHours: null });
      api.addType.mockResolvedValue(night);
      show(ClaimTypesPage);
      expect(
        (await screen.findByText('Set the monthly hours')).closest('a'),
      ).toHaveAttribute('href', '/claims/settings');
      fireEvent.click(screen.getByText('Add claim type'));

      openDropdown('How it is paid');
      expect(screen.getByRole('option', { name: 'By the hour' })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      write('Name', 'Night allowance');
      write('How it is paid', 'per_night');
      write('Amount a night (₦)', '3,000');
      fireEvent.click(screen.getByLabelText('Add it to taxable pay'));
      fireEvent.click(screen.getByText('Save'));
      await waitFor(() =>
        expect(api.addType).toHaveBeenCalledWith(
          expect.objectContaining({
            basis: 'per_night',
            rateKobo: 300_000,
            taxable: false,
            monthlyCapKobo: null,
          }),
        ),
      );
    });

    it('says what needs fixing, and sends nothing', async () => {
      show(ClaimTypesPage);
      await screen.findByText('Weekend overtime');
      fireEvent.click(screen.getByText('Add claim type'));
      write('Name', 'Wrong');
      write('Times the hourly rate', '11');
      write(/^Limit for one person/, 'lots');
      fireEvent.click(screen.getByLabelText('People you choose'));
      fireEvent.click(screen.getByText('Save'));

      expect(
        screen.getByText('Enter a number up to 10, such as 1.5.'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Enter an amount, or leave it empty for no limit.'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Choose at least one person.'),
      ).toBeInTheDocument();
      expect(api.addType).not.toHaveBeenCalled();
    });

    it('changes one, and explains a name already used', async () => {
      api.updateType.mockRejectedValue(
        refused(409, 'a claim type with this name exists'),
      );
      show(ClaimTypesPage);
      fireEvent.click(await screen.findByLabelText('Change Weekend overtime'));
      expect(screen.getByLabelText('Times the hourly rate')).toHaveValue('2');
      // how it is paid stays what it was
      expect(screen.queryByLabelText('How it is paid')).toBeNull();
      write('Name', 'Night allowance');
      fireEvent.click(screen.getByText('Save'));

      expect(
        await screen.findByText('You already have a claim type with this name.'),
      ).toBeInTheDocument();
      expect(api.updateType).toHaveBeenCalledWith(
        'type-1',
        expect.not.objectContaining({ basis: 'hourly' }),
      );
    });

    it('archives one', async () => {
      api.setTypeArchived.mockResolvedValue(weekend);
      show(ClaimTypesPage);
      fireEvent.click(await screen.findByLabelText('Archive Weekend overtime'));

      await waitFor(() =>
        expect(api.setTypeArchived).toHaveBeenCalledWith('type-1', true),
      );
    });

    it('is read-only for someone who cannot change staff records', async () => {
      show(ClaimTypesPage, 'read');
      await screen.findByText('Weekend overtime');

      expect(screen.queryByText('Add claim type')).not.toBeInTheDocument();
      expect(screen.queryByText('Archive')).not.toBeInTheDocument();
    });

    it('is not available when either switch is off', async () => {
      api.getTypes.mockRejectedValue(refused(404));
      const { unmount } = show(ClaimTypesPage);
      expect(
        await screen.findByText('This page is not available yet.'),
      ).toBeInTheDocument();
      unmount();

      api.getTypes.mockClear();
      config.setEnv({});
      show(ClaimTypesPage);
      expect(
        screen.getByText('This page is not available yet.'),
      ).toBeInTheDocument();
      expect(api.getTypes).not.toHaveBeenCalled();
    });
  });

  describe('settings', () => {
    const HOURS = 'Hours your employees work in a month';

    it('starts empty, with no number filled in for the employer', async () => {
      api.getSettings.mockResolvedValue({ monthlyHours: null });
      api.saveSettings.mockResolvedValue({ monthlyHours: 173.33 });
      show(SettingsPage);
      expect(await screen.findByLabelText(HOURS)).toHaveValue('');
      fireEvent.click(screen.getByText('Save'));
      expect(
        screen.getByText('Enter a number from 1 to 744, such as 160.'),
      ).toBeInTheDocument();
      expect(api.saveSettings).not.toHaveBeenCalled();

      write(HOURS, '173.33');
      fireEvent.click(screen.getByText('Save'));
      await waitFor(() =>
        expect(api.saveSettings).toHaveBeenCalledWith({ monthlyHours: 173.33 }),
      );
    });

    it('lists public holidays by year, and removes one', async () => {
      const year = new Date().getFullYear();
      api.getHolidays.mockResolvedValue([
        { id: 'holiday-1', date: `${year}-10-01`, name: 'Independence Day' },
      ]);
      api.removeHoliday.mockResolvedValue(undefined);
      show(SettingsPage);
      expect(await screen.findByText('Independence Day')).toBeInTheDocument();
      expect(screen.getByText(`October 1, ${year}`)).toBeInTheDocument();
      fireEvent.click(screen.getByLabelText('Remove Independence Day'));
      await waitFor(() =>
        expect(api.removeHoliday).toHaveBeenCalledWith('holiday-1'),
      );
      fireEvent.click(screen.getByText(String(year + 1)));
      await waitFor(() =>
        expect(api.getHolidays).toHaveBeenLastCalledWith(year + 1),
      );
    });

    it('is read-only for someone who can only look', async () => {
      show(SettingsPage, 'read');
      expect(await screen.findByLabelText(HOURS)).toBeDisabled();
      expect(screen.queryByText('Save')).not.toBeInTheDocument();
      expect(
        screen.queryByLabelText('Add public holiday'),
      ).not.toBeInTheDocument();
    });
  });
});
