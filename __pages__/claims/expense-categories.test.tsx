import { fireEvent, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Administrator, ExpenseCategory, User } from 'src/api/types';
import { config } from 'src/helpers/config';
import CategoriesPage from '../../pages/claims/categories';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    claims: {
      getCategories: jest.fn(),
      addCategory: jest.fn(),
      updateCategory: jest.fn(),
      setCategoryArchived: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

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
const show = (level: 'read' | 'write' = 'write') =>
  renderWithStore(<CategoriesPage />, {
    user,
    administrator: {
      id: 'admin-1',
      isRoot: false,
      user,
      role: { name: 'HR', permissions: [{ group: 'Employee', level }] },
    } as unknown as Administrator,
  });
const write = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const fuel: ExpenseCategory = {
  id: 'category-1',
  name: 'Fuel',
  claimLimitKobo: 2_000_000,
  monthlyLimitKobo: 5_000_000,
  receiptAboveKobo: 500_000,
  status: 'active',
};
const hotel: ExpenseCategory = {
  id: 'category-2',
  name: 'Hotel',
  claimLimitKobo: null,
  monthlyLimitKobo: null,
  receiptAboveKobo: 0,
  status: 'archived',
};

describe('Expense categories (M03-02)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_CLAIMS: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/claims/categories',
      asPath: '/claims/categories',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getCategories.mockResolvedValue([fuel, hotel]);
  });
  afterAll(() => config.setEnv({}));

  it('shows the limits and when a receipt is needed', async () => {
    show();
    expect(await screen.findByText('Above ₦5,000')).toBeInTheDocument();
    expect(screen.getByText('₦20,000')).toBeInTheDocument();
    expect(screen.getByText('₦50,000')).toBeInTheDocument();
    expect(screen.queryByText('Always')).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Show archived categories (1)'));

    expect(screen.getByText('Always')).toBeInTheDocument();
    expect(screen.getAllByText('None')).toHaveLength(2);
  });

  it('adds one, and asks when a receipt is needed', async () => {
    api.addCategory.mockResolvedValue(fuel);
    show();
    await screen.findByText('Fuel');
    fireEvent.click(screen.getByText('Add category'));
    write('Name', ' Data ');
    fireEvent.click(screen.getByText('Save'));

    expect(
      screen.getByText('Choose when a receipt is needed.'),
    ).toBeInTheDocument();
    expect(api.addCategory).not.toHaveBeenCalled();

    fireEvent.click(screen.getByLabelText('Only above an amount'));
    write('Needs a receipt above (₦)', '2,500.50');
    write(/^Limit for one claim/, '10,000');
    fireEvent.click(screen.getByText('Save'));
    await waitFor(() =>
      expect(api.addCategory).toHaveBeenCalledWith({
        name: 'Data',
        claimLimitKobo: 1_000_000,
        monthlyLimitKobo: null,
        receiptAboveKobo: 250_050,
      }),
    );
    await waitFor(() => expect(api.getCategories).toHaveBeenCalledTimes(2));
  });

  it('says what needs fixing, and sends nothing', async () => {
    show();
    await screen.findByText('Fuel');
    fireEvent.click(screen.getByText('Add category'));
    write('Name', 'Wrong');
    write(/^Limit for one claim/, '60,000');
    write(/^Limit for one person/, '50,000');
    fireEvent.click(screen.getByLabelText('Only above an amount'));
    fireEvent.click(screen.getByText('Save'));

    expect(
      screen.getByText('This cannot be more than the monthly limit.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Enter an amount, such as 5,000.'),
    ).toBeInTheDocument();
    expect(api.addCategory).not.toHaveBeenCalled();
  });

  it('changes one, and says when the name is taken', async () => {
    api.updateCategory.mockRejectedValue(
      refused(409, 'an expense category with this name exists'),
    );
    show();
    await screen.findByText('Fuel');
    fireEvent.click(screen.getByLabelText('Change Fuel'));
    fireEvent.click(screen.getByLabelText('Always'));
    write(/^Limit for one claim/, '');
    fireEvent.click(screen.getByText('Save'));

    expect(
      await screen.findByText(
        'You already have an expense category with this name.',
      ),
    ).toBeInTheDocument();
    expect(api.updateCategory).toHaveBeenCalledWith('category-1', {
      name: 'Fuel',
      claimLimitKobo: null,
      monthlyLimitKobo: 5_000_000,
      receiptAboveKobo: 0,
    });
  });

  it('archives one', async () => {
    api.setCategoryArchived.mockResolvedValue({ ...fuel, status: 'archived' });
    show();
    await screen.findByText('Fuel');
    fireEvent.click(screen.getByLabelText('Archive Fuel'));
    await waitFor(() =>
      expect(api.setCategoryArchived).toHaveBeenCalledWith('category-1', true),
    );
  });

  it('is read only without the right permission', async () => {
    show('read');
    await screen.findByText('Fuel');
    expect(screen.queryByText('Add category')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Change Fuel')).not.toBeInTheDocument();
  });

  it('opens nothing while the switches are off', async () => {
    config.setEnv({});
    show();
    expect(api.getCategories).not.toHaveBeenCalled();
  });

  it('says so when the company does not have claims', async () => {
    api.getCategories.mockRejectedValue(refused(404));
    show();
    await waitFor(() => expect(api.getCategories).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByText('Add category')).not.toBeInTheDocument(),
    );
  });
});
