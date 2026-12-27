import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useRouter } from 'next/router';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  ApprovalRequest,
  EmployeeClaim,
  EmployeeClaimDetails,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';
import ClaimsPage from '../../pages/claims';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    claims: {
      getClaims: jest.fn(),
      getClaim: jest.fn(),
      getReceiptLink: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));

const api = $api.claims as unknown as Record<string, jest.Mock>;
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
const show = () =>
  renderWithStore(<ClaimsPage />, {
    user,
    administrator: {
      id: 'admin-1',
      isRoot: false,
      user,
      role: {
        name: 'HR',
        permissions: [{ group: 'Employee', level: 'read' }],
      },
    } as unknown as Administrator,
  });

const overtime: EmployeeClaim = {
  id: 'claim-1',
  kind: 'work',
  name: 'Weekend overtime',
  basis: 'hourly',
  lines: [
    {
      date: '2026-12-19',
      quantity: 8,
      amountKobo: 3_000_000,
      holiday: null,
    },
  ],
  amountKobo: 3_000_000,
  hourlyRateKobo: 187_500,
  multiplier: 2,
  rateKobo: null,
  note: 'Stock count',
  file: null,
  declared: false,
  flags: ['over_monthly_limit'],
  status: 'submitted',
  createdAt: '2026-12-20T09:00:00.000Z',
  decidedAt: null,
  comment: null,
  employee: { id: 'employee-1', firstname: 'Tunde', lastname: 'Obi' },
  taxable: true,
  monthlyLimitKobo: 2_000_000,
  claimLimitKobo: null,
  pay: null,
};
const fuel: EmployeeClaim = {
  ...overtime,
  id: 'claim-2',
  kind: 'expense',
  name: 'Fuel',
  basis: null,
  lines: [
    {
      date: '2026-12-10',
      quantity: 1,
      amountKobo: 1_850_000,
      holiday: null,
    },
  ],
  amountKobo: 1_850_000,
  hourlyRateKobo: null,
  multiplier: null,
  note: '',
  file: { id: 'file-1', filename: 'fuel.pdf' },
  flags: ['duplicate_receipt'],
  status: 'approved',
  employee: { id: 'employee-2', firstname: 'Amaka', lastname: 'Eze' },
  taxable: false,
  pay: { state: 'paid', month: 'December', year: 2026 },
  monthlyLimitKobo: null,
};
const details = (
  claim: EmployeeClaim,
  rest: Partial<EmployeeClaimDetails> = {},
): EmployeeClaimDetails => ({
  ...claim,
  waitingOn: 'hr',
  sentBy: null,
  duplicates: [],
  ...rest,
});
const page = (data: EmployeeClaim[]) => ({
  message: 'claims',
  data,
  meta: { total: data.length, perPage: 20, page: 1, pageCount: 1 },
});

describe('Claims employees sent (M03-04)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_CLAIMS: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/claims',
      asPath: '/claims',
      query: {},
      push: jest.fn(),
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    api.getClaims.mockResolvedValue(page([overtime, fuel]));
  });
  afterAll(() => config.setEnv({}));

  it('lists them, and marks the ones that need a closer look', async () => {
    show();
    const row = (await screen.findByText('Tunde Obi')).closest(
      'tr',
    ) as HTMLElement;
    expect(within(row).getByText('₦30,000')).toBeInTheDocument();
    expect(within(row).getByText('Sat 19 Dec 2026')).toBeInTheDocument();
    expect(within(row).getByText('Needs a closer look')).toBeInTheDocument();
    expect(
      screen.getByText('Paid with the December 2026 payroll'),
    ).toBeInTheDocument();
    // decided already, so there is nothing left to look at
    expect(screen.getAllByText('Needs a closer look')).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: 'Decide the ones that are waiting' }),
    ).toHaveAttribute('href', '/approvals');
  });

  it('shows how the amount was worked out', async () => {
    api.getClaim.mockResolvedValue(
      details(overtime, {
        sentBy: { id: 'employee-3', firstname: 'Kemi', lastname: 'Ade' },
      }),
    );
    show();
    fireEvent.click(
      await screen.findByLabelText('View Weekend overtime from Tunde Obi'),
    );
    const claim = await screen.findByRole('region', { name: 'Claim' });

    expect(claim).toHaveTextContent('₦1,875 an hour, times 2 · Taxable');
    expect(within(claim).getByText('8 hours')).toBeInTheDocument();
    expect(claim).toHaveTextContent(
      'Look at this before you decideIt takes them over the monthly limit of ₦20,000.',
    );
    expect(claim).toHaveTextContent('Sent by Kemi Ade, their line manager.');
  });

  it('filters by status', async () => {
    show();
    await screen.findByText('Tunde Obi');
    api.getClaims.mockResolvedValue(page([]));
    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'rejected' },
    });
    expect(
      await screen.findByText('No claims match this filter'),
    ).toBeInTheDocument();
    expect(api.getClaims).toHaveBeenLastCalledWith({
      page: 1,
      limit: 20,
      status: 'rejected',
    });
  });

  it('can be loaded again after a failure', async () => {
    api.getClaims.mockRejectedValueOnce(refused(500));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Tunde Obi')).toBeInTheDocument();
  });

  it.each(['the website', 'the server'])(
    'shows nothing while %s has claims off',
    async (where) => {
      if (where === 'the website') config.setEnv({});
      api.getClaims.mockRejectedValue(refused(404));
      show();
      await waitFor(() =>
        expect(screen.queryByLabelText('Status')).not.toBeInTheDocument(),
      );
      expect(screen.queryByText('Tunde Obi')).not.toBeInTheDocument();
      expect(api.getClaims).toHaveBeenCalledTimes(
        where === 'the website' ? 0 : 1,
      );
    },
  );

  it('shows the claim, its receipt and its double in Approvals', async () => {
    const tab = { opener: null, location: { href: '' }, close: jest.fn() };
    const openTab = jest
      .spyOn(window, 'open')
      .mockReturnValue(tab as unknown as Window);
    api.getReceiptLink.mockResolvedValue('https://files.example.test/fuel');
    api.getClaim.mockResolvedValue(
      details(fuel, {
        duplicates: [
          {
            ...fuel,
            id: 'claim-3',
            employee: { id: 'employee-4', firstname: 'Bola', lastname: 'Eze' },
          },
        ],
      }),
    );
    renderWithStore(
      <ApprovalDetails
        request={
          {
            id: 'request-1',
            type: 'claim',
            subjectId: 'claim-2',
            status: 'pending',
            waitingOn: 'hr',
            employee: fuel.employee,
            steps: [],
            createdAt: '2026-12-20T09:00:00.000Z',
            updatedAt: '2026-12-20T09:00:00.000Z',
          } as ApprovalRequest
        }
        canDecide
        onDecided={jest.fn()}
      />,
      {},
    );
    expect(
      await screen.findByText('The same receipt is on another claim.'),
    ).toBeInTheDocument();
    expect(api.getClaim).toHaveBeenCalledWith('claim-2');
    expect(
      screen.getByRole('list', { name: 'Claims it looks like' }),
    ).toHaveTextContent('Bola Eze, Fuel');
    fireEvent.click(screen.getByText('Open fuel.pdf'));

    await waitFor(() =>
      expect(tab.location.href).toBe('https://files.example.test/fuel'),
    );
    expect(api.getReceiptLink).toHaveBeenCalledWith('file-1');
    openTab.mockRestore();
  });
});
