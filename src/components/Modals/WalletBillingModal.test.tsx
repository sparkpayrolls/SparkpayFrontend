import NiceModal from '@ebay/nice-modal-react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { WalletBillingModal } from './WalletBillingModal.component';

const mockCompany = {
  id: 'c1',
  bank: 'b1',
  bvn: '',
  bvnName: 'Test Person',
  accountNumber: '0123456789',
  country: { id: 'ng', name: 'Nigeria' },
};

jest.mock('src/redux/hooks', () => ({
  useAppDispatch: () => jest.fn(),
  useAppSelector: (select: Function) =>
    select({ administrator: { company: mockCompany }, user: { id: 'u1' } }),
}));
jest.mock('src/helpers/hooks/use-banks.hook', () => ({
  useBanks: () => ({ banks: [{ id: 'b1', name: 'Bank' }], loading: false }),
}));
jest.mock('src/api', () => ({
  $api: {
    payout: { resolveAccount: jest.fn(() => Promise.resolve({})) },
    company: { updateCompanyById: jest.fn(() => Promise.resolve({})) },
    companyWallet: { createTransactionAccount: jest.fn() },
  },
}));

const enterBvn = (bvn: string) => {
  fireEvent.change(screen.getByPlaceholderText('Enter BVN'), {
    target: { value: bvn },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Create Transaction Account' }),
  );
};

beforeEach(() => {
  jest.clearAllMocks();
  render(<NiceModal.Provider>page</NiceModal.Provider>);
  act(() => {
    NiceModal.show(WalletBillingModal, {});
  });
});

afterEach(() => act(() => NiceModal.remove(WalletBillingModal as never)));

it('catches a 12-digit BVN under the field and sends nothing', async () => {
  enterBvn('123456789012');

  expect(
    await screen.findByText('A BVN has 11 digits. You entered 12.'),
  ).toBeInTheDocument();
  expect($api.company.updateCompanyById).not.toHaveBeenCalled();
});

it('explains a refused BVN on the form, with no code', async () => {
  (
    $api.companyWallet.createTransactionAccount as jest.Mock
  ).mockRejectedValueOnce(
    HttpError.parse({
      isAxiosError: true,
      message: 'Request failed with status code 400',
      config: { url: '/company-wallets/transactions/accounts', method: 'post' },
      response: {
        status: 400,
        data: { message: 'Request failed with status code 400' },
      },
    }),
  );
  enterBvn('123 4567 8901');

  expect(await screen.findByText('Account not created')).toBeInTheDocument();
  expect(screen.getByText(/could not confirm this BVN/)).toBeInTheDocument();
  expect(screen.queryByText(/status code/)).not.toBeInTheDocument();
  await waitFor(() =>
    expect($api.company.updateCompanyById).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ bvn: '12345678901' }),
    ),
  );
});
