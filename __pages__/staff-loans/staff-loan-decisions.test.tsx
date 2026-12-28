import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  Administrator,
  ApprovalRequest,
  StaffLoanDetails,
  StaffLoanReview,
  User,
} from 'src/api/types';
import { config } from 'src/helpers/config';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';
import {
  DeclineLoanForm,
  PaidOutsideForm,
  RequestTermsForm,
} from '@/components/StaffLoans/loan-decision-modals.component';
import { LoanNextStep } from '@/components/StaffLoans/loan-next-step.component';
import {
  monthChoices,
  problemWords,
  termWords,
} from '@/components/StaffLoans/staff-loan.helpers';
import NewLoanPage from '../../pages/staff-loans/new';
import SettingsPage from '../../pages/staff-loans/settings';
import { renderWithStore } from '../../test/render-with-store';

jest.mock('src/api', () => ({
  $api: {
    staffLoan: {
      canSign: jest.fn(),
      walletFee: jest.fn(),
      getPolicy: jest.fn(),
      savePolicy: jest.fn(),
      createLoan: jest.fn(),
      getReview: jest.fn(),
      setRequestTerms: jest.fn(),
      approve: jest.fn(),
      decline: jest.fn(),
      cancel: jest.fn(),
      sendAgreement: jest.fn(),
      getPayout: jest.fn(),
      payInPayroll: jest.fn(),
      payFromWallet: jest.fn(),
      paidOutside: jest.fn(),
      cancelPayout: jest.fn(),
    },
  },
}));
jest.mock('next/router', () => ({ useRouter: jest.fn() }));
jest.mock('@/components/EmploymentProfile/employee-select.component', () => ({
  EmployeeSelect: ({
    onChange,
    error,
  }: {
    // eslint-disable-next-line no-unused-vars
    onChange(id: string): void;
    error?: string;
  }) => (
    <button type="button" onClick={() => onChange('employee-1')}>
      Pick Tunde {error}
    </button>
  ),
}));

const api = $api.staffLoan as unknown as Record<string, jest.Mock>;
const push = jest.fn();
const user = { id: 'u1', firstname: 'Ada', emailVerified: true } as User;
const admin = (level: 'read' | 'write', group = 'Payroll') =>
  ({
    id: 'a1',
    isRoot: false,
    user,
    role: { name: 'Finance', permissions: [{ group, level }] },
  } as unknown as Administrator);
const [NEXT] = monthChoices();
const loan: StaffLoanDetails = {
  id: 'loan-1',
  employeeId: 'employee-1',
  employee: { id: 'employee-1', firstname: 'Tunde', lastname: 'Bello' },
  status: 'requested',
  origin: 'request',
  principalKobo: 25_000_000,
  instalmentKobo: 10_000_000,
  startPeriod: NEXT,
  expectedEndPeriod: NEXT,
  reason: 'School fees',
  imported: null,
  proposedTerms: null,
  agreement: null,
  balanceKobo: 0,
  paidOutKobo: 0,
  repaidKobo: 0,
  repaymentsMade: 0,
  nextRepayment: null,
  createdAt: '2027-03-01T10:00:00.000Z',
  schedule: { planned: [], remaining: [] },
};
const review: StaffLoanReview = {
  usualNetPayKobo: 60_000_000,
  otherDeductionsKobo: 0,
  limitKobo: 20_000_000,
  shareOfPay: 17,
  problems: [],
  warnings: [],
  earlierLoans: [{ id: 'l0', status: 'closed', principalKobo: 5_000_000 }],
  needsSecondApprover: false,
  approval: null,
};
const agreement = {
  available: true,
  requestId: null as string | null,
  status: null as string | null,
  signBy: null as string | null,
  companySigned: false,
};
const policy = {
  maxPrincipalKobo: null,
  minTermMonths: 3,
  maxTermMonths: 12,
  deductionLimit: { numerator: 1, denominator: 3 },
  minServiceMonths: 0,
  oneOpenLoanPerEmployee: true,
  secondApproverAboveKobo: null,
};

const onChange = jest.fn();
const step = (changes: Partial<StaffLoanDetails> = {}, canWrite = true) =>
  renderWithStore(
    <LoanNextStep
      loan={{ ...loan, ...changes }}
      canWrite={canWrite}
      onChange={onChange}
    />,
    { user, administrator: admin('write') },
  );
const show = (Page: typeof SettingsPage, administrator = admin('write')) =>
  renderWithStore(<Page />, { user, administrator });
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));

describe('Deciding a staff loan (M16-02)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    config.setEnv({ NEXT_PUBLIC_FEATURE_STAFF_LOANS: 'true' });
    (useRouter as jest.Mock).mockReturnValue({
      pathname: '/staff-loans',
      asPath: '/staff-loans',
      query: {},
      push,
      replace: jest.fn(),
      events: { on: jest.fn(), off: jest.fn() },
    });
    onChange.mockResolvedValue(undefined);
    api.getReview.mockResolvedValue(review);
    api.canSign.mockResolvedValue(true);
    api.walletFee.mockResolvedValue(null);
    api.getPolicy.mockResolvedValue(policy);
    api.getPayout.mockResolvedValue({ payout: null, waiting: null });
  });
  afterEach(() => config.setEnv({}));

  it('shows their pay, the share taken and earlier loans', async () => {
    step();

    expect(await screen.findByText('17%')).toBeInTheDocument();
    expect(screen.getByText('₦ 600,000')).toBeInTheDocument();
    expect(screen.getByText('₦ 50,000 (Repaid)')).toBeInTheDocument();
  });

  it('approves once', async () => {
    step();
    await press('Approve');

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    // an older server gives no version, and refuses to be sent one
    expect(api.approve).toHaveBeenCalledWith('loan-1', undefined);
  });

  describe('approves only the terms on the screen (M16-04)', () => {
    const refusal = (status: number, body: Record<string, unknown>) =>
      HttpError.parse({
        isAxiosError: true,
        response: { status, data: body },
        config: { url: '/hr/staff-loans/loan-1/decision', method: 'post' },
      } as never);
    /** The page around the card: `latest` is what the server has now. */
    const page = (shown: Partial<StaffLoanDetails>, latest = shown) => {
      const Page = () => {
        const [current, setCurrent] = useState({ ...loan, ...shown });
        onChange.mockImplementation(async () =>
          setCurrent({ ...loan, ...latest }),
        );

        return <LoanNextStep loan={current} canWrite onChange={onChange} />;
      };
      renderWithStore(<Page />, { user, administrator: admin('write') });
    };
    let failed: jest.SpyInstance;
    let saved: jest.SpyInstance;
    const said = () => {
      const { container, unmount } = render(failed.mock.calls[0][0]);
      const text = container.textContent;
      unmount();

      return text;
    };
    beforeEach(() => {
      failed = jest.spyOn(toast, 'error').mockReturnValue('');
      saved = jest.spyOn(toast, 'success').mockReturnValue('');
    });
    afterEach(() => {
      failed.mockRestore();
      saved.mockRestore();
    });

    it('says the terms changed, and shows the new ones', async () => {
      api.approve.mockRejectedValueOnce(
        // the server's error answer has the words only, not the code
        refusal(409, {
          message:
            'The terms of this request have changed. Read them again, then decide.',
        }),
      );
      page({ termsVersion: 1 }, { termsVersion: 2 });
      await screen.findByText('17%');
      api.getReview.mockResolvedValue({ ...review, shareOfPay: 31 });
      await press('Approve');

      expect(await screen.findByText('31%')).toBeInTheDocument();
      expect(api.approve).toHaveBeenCalledWith('loan-1', 1);
      expect(said()).toBe(
        'Request not approvedThe terms changed after you opened this page. Read them again, then decide.',
      );
      expect(saved).not.toHaveBeenCalled();

      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Approve' })).toBeEnabled(),
      );
      await press('Approve');
      await waitFor(() =>
        expect(api.approve).toHaveBeenLastCalledWith('loan-1', 2),
      );
    });

    it('never offers Approve beside the pay check of older terms', async () => {
      api.approve.mockRejectedValueOnce(refusal(409, {}));
      page({ termsVersion: 1 }, { termsVersion: 2 });
      await screen.findByText('17%');
      api.getReview.mockReturnValue(new Promise(() => undefined));
      await press('Approve');

      await waitFor(() =>
        expect(screen.queryByText('17%')).not.toBeInTheDocument(),
      );
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('shows that two people are needed by now', async () => {
      api.approve.mockRejectedValueOnce(
        refusal(409, {
          message:
            'This loan now needs a second approver, so it has to be approved again by two people.',
        }),
      );
      page({ termsVersion: 1 });
      await screen.findByText('17%');
      api.getReview.mockResolvedValue({ ...review, needsSecondApprover: true });
      await press('Approve');

      expect(
        await screen.findByText('Two people must approve'),
      ).toBeInTheDocument();
      expect(said()).toMatch(/now needs two people to approve it/);
    });

    it('loads a page again that was opened before the server update', async () => {
      api.approve.mockRejectedValueOnce(
        refusal(422, {
          message: 'Validation Error',
          errors: { termsVersion: 'termsVersion must be an integer number' },
        }),
      );
      page({}, { termsVersion: 1 });
      await press('Approve');
      await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(failed).toHaveBeenCalled());
      expect(said()).toMatch(/This page was out of date/);

      await press('Approve');
      await waitFor(() =>
        expect(api.approve).toHaveBeenLastCalledWith('loan-1', 1),
      );
    });

    it('keeps the page as it is after any other failure', async () => {
      api.approve.mockRejectedValueOnce(refusal(500, {}));
      page({ termsVersion: 1 });
      await press('Approve');

      await waitFor(() => expect(failed).toHaveBeenCalled());
      expect(onChange).not.toHaveBeenCalled();
      expect(api.getReview).toHaveBeenCalledTimes(1);
    });
  });

  it('has words for an import row that is their own loan', () => {
    expect(problemWords(['own_loan'])).toBe(
      'This is your own loan. Ask another administrator to bring it in.',
    );
  });

  it('says when a second person is needed', async () => {
    api.getReview.mockResolvedValue({ ...review, needsSecondApprover: true });
    step();

    expect(
      await screen.findByText('Two people must approve'),
    ).toBeInTheDocument();
  });

  it('gives no buttons to someone who can only look', async () => {
    step({}, false);
    await screen.findByText('17%');

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('needs a reason to decline', async () => {
    const onDone = jest.fn();
    renderWithStore(<DeclineLoanForm loan={loan} onDone={onDone} />);
    await press('Decline request');
    expect(api.decline).not.toHaveBeenCalled();
    type('Reason (the employee sees this)', ' Ask in June ');
    await press('Decline request');

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.decline).toHaveBeenCalledWith('loan-1', 'Ask in June');
  });

  it('changes the terms, and says why the server refused them', async () => {
    api.setRequestTerms.mockRejectedValueOnce(
      HttpError.parse({
        isAxiosError: true,
        response: {
          status: 422,
          data: { message: 'no', problems: ['over_deduction_limit'] },
        },
      } as never),
    );
    const onDone = jest.fn();
    renderWithStore(<RequestTermsForm loan={loan} onDone={onDone} />);
    expect(
      screen.getByText(/Repaid in 3 months, with ₦ 50,000 in the last one/),
    ).toBeInTheDocument();
    type('Amount', '900,000');
    type('Monthly repayment', '450,000');
    await press('Save terms');

    expect(
      await screen.findByText(termWords(['over_deduction_limit'])),
    ).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    expect(api.setRequestTerms).toHaveBeenCalledWith('loan-1', {
      principalKobo: 90_000_000,
      instalmentKobo: 45_000_000,
      startMonth: NEXT.month,
      startYear: NEXT.year,
    });
  });

  it('sends the agreement, then shows who has to sign', async () => {
    const { unmount } = step({ status: 'approved', agreement });
    await press('Send to sign');
    await waitFor(() =>
      expect(api.sendAgreement).toHaveBeenCalledWith('loan-1'),
    );
    unmount();

    step({
      status: 'approved',
      agreement: { ...agreement, requestId: 'letter-1', status: 'sent' },
    });
    expect(
      screen.getByRole('link', { name: 'Open the agreement' }),
    ).toHaveAttribute('href', '/employees/letters/letter-1');
    expect(
      screen.getByText('Waiting for the person who signs for your company.'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Send to sign' }),
    ).not.toBeInTheDocument();
  });

  it('offers to send again after the employee declined', () => {
    step({
      status: 'approved',
      agreement: { ...agreement, requestId: 'letter-1', status: 'declined' },
    });

    expect(
      screen.getByRole('button', { name: 'Send it again' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Open the agreement' }),
    ).not.toBeInTheDocument();
  });

  it('says when signing is off', () => {
    step({ status: 'approved', agreement: { ...agreement, available: false } });

    expect(screen.getByText(/Signing is not switched on/)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Send to sign' }),
    ).not.toBeInTheDocument();
  });

  it('pays with payroll, and shows it waiting there', async () => {
    step({ status: 'signed' });
    api.getPayout.mockResolvedValue({
      payout: { method: 'next_payroll', state: 'pending', period: NEXT },
      waiting: 'not_in_payroll',
    });
    await press('Pay with the next payroll');

    expect(
      await screen.findByText(/They are not in that payroll/),
    ).toBeInTheDocument();
    expect(api.payInPayroll).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByRole('button', { name: 'Pay with the next payroll' }),
    ).not.toBeInTheDocument();
    await press('Take it out of payroll');
    await waitFor(() =>
      expect(api.cancelPayout).toHaveBeenCalledWith('loan-1'),
    );
  });

  describe('paid from the SparkPay wallet', () => {
    const WALLET = 'Pay from your SparkPay wallet';
    const wallet = (
      state: string | null,
      waiting: string | null = null,
      endedReason: string | null = null,
    ) => ({
      payout: state && { method: 'wallet', state, period: null, endedReason },
      waiting,
      paysFromWallet: true,
      feeKobo: 25_000,
      paidOut: state === 'paid',
    });
    const button = (name: string) => screen.queryByRole('button', { name });

    it('says before signing that the money then leaves the wallet', async () => {
      api.getPayout.mockResolvedValue(wallet(null));
      step({ status: 'approved', agreement });

      expect(
        await screen.findByText(/250,000 goes from your SparkPay wallet/),
      ).toBeInTheDocument();
      expect(screen.getByText('₦ 250')).toBeInTheDocument();
      expect(screen.getByText('₦ 250,250')).toBeInTheDocument();
    });

    it('does not say so for a loan from before SparkPay', async () => {
      api.getPayout.mockResolvedValue(wallet(null));
      step({ status: 'approved', agreement, origin: 'import' });
      await waitFor(() => expect(button('Send to sign')).toBeInTheDocument());

      expect(api.getPayout).not.toHaveBeenCalled();
      expect(screen.queryByText(/SparkPay wallet/)).not.toBeInTheDocument();
    });

    it('offers only the wallet, and shows the loan again after paying', async () => {
      api.getPayout.mockResolvedValue(wallet(null));
      api.payFromWallet.mockResolvedValue(wallet('pending', 'sending'));
      step({ status: 'signed' });
      await screen.findByRole('button', { name: WALLET });
      expect(button('Pay with the next payroll')).not.toBeInTheDocument();
      expect(button('I have already paid it')).not.toBeInTheDocument();

      api.getPayout.mockResolvedValue(wallet('pending', 'sending'));
      await press(WALLET);
      expect(
        await screen.findByText(/on its way to the employee/),
      ).toBeInTheDocument();
      expect(api.payFromWallet).toHaveBeenCalledWith('loan-1');
      expect(onChange).toHaveBeenCalledTimes(1);
      // money has left the wallet, so nothing here can stop or repeat it
      expect(button(WALLET)).not.toBeInTheDocument();
      expect(button('Take it out of payroll')).not.toBeInTheDocument();
      expect(button('Cancel this loan')).not.toBeInTheDocument();

      await press('Check again');
      expect(onChange).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['wallet_short', /not enough money in your SparkPay wallet/],
      ['no_bank_details', /do not have the employee’s bank details/],
      ['employee_inactive', /not active/],
      ['payroll_first', /payroll comes first/],
      ['in_line', /pay this one next/],
      ['try_again', /Nothing left your wallet/],
    ])('says why it waits: %s', async (reason, words) => {
      api.getPayout.mockResolvedValue(wallet('waiting', reason, reason));
      step({ status: 'signed' });

      expect(await screen.findByText(words)).toBeInTheDocument();
      expect(button(WALLET)).toBeInTheDocument();
      expect(button('Cancel this loan')).toBeInTheDocument();
    });

    it('does not say it was paid when it still waits', async () => {
      const saved = jest.spyOn(toast, 'success').mockReturnValue('');
      const failed = jest.spyOn(toast, 'error').mockReturnValue('');
      const short = wallet('waiting', 'wallet_short', 'wallet_short');
      api.getPayout.mockResolvedValue(short);
      api.payFromWallet.mockResolvedValue(short);
      step({ status: 'signed' });
      await press(WALLET);

      await waitFor(() => expect(failed).toHaveBeenCalled());
      expect(saved).not.toHaveBeenCalled();
      saved.mockRestore();
      failed.mockRestore();
    });

    it('says the money is back after a failure, and can try again', async () => {
      api.getPayout.mockResolvedValue(wallet('released', null, 'bank_failed'));
      step({ status: 'signed' });

      expect(
        await screen.findByText(/The money is back in your wallet/),
      ).toBeInTheDocument();
      expect(button(WALLET)).toBeInTheDocument();
    });

    it('says how much to add, and that payroll comes first', async () => {
      api.getPayout.mockResolvedValue({
        ...wallet('waiting', 'payroll_first'),
        shortKobo: 1_500_000,
      });
      step({ status: 'signed' });

      expect(
        await screen.findByText(
          /being kept for payroll, which comes first\. Add ₦ 15,000/,
        ),
      ).toBeInTheDocument();
    });

    it.each([
      ['charging', /We are taking the money/],
      ['refunding', /putting the money back/],
      ['being_checked', /We are checking/],
    ])('never says the money is on its way while %s', async (waiting, words) => {
      api.getPayout.mockResolvedValue(wallet('pending', waiting));
      step({ status: 'signed' });

      expect(await screen.findByText(words)).toBeInTheDocument();
      expect(screen.queryByText(/has left your wallet/)).toBeNull();
      expect(button(WALLET)).not.toBeInTheDocument();
    });

    it('promises nothing while the switch is off', async () => {
      api.getPayout.mockResolvedValue({
        ...wallet('waiting', 'wallet_short'),
        paysFromWallet: false,
      });
      step({ status: 'signed' });

      expect(await screen.findByText(/switched off/)).toBeInTheDocument();
      expect(screen.queryByText(/we will pay it/)).toBeNull();
      expect(button(WALLET)).not.toBeInTheDocument();
      expect(button('I have already paid it')).toBeInTheDocument();
    });

    it.each([
      ['paid', null, 'success', 'Loan paid'],
      ['pending', 'sending', 'success', 'Payment started'],
      ['released', null, 'error', null],
      ['pending', 'refunding', 'error', null],
      ['pending', 'being_checked', 'error', null],
    ])('after the button, %s %s is a %s', async (state, waiting, kind, said) => {
      const saved = jest.spyOn(toast, 'success').mockReturnValue('');
      const failed = jest.spyOn(toast, 'error').mockReturnValue('');
      api.getPayout.mockResolvedValue(wallet(null));
      api.payFromWallet.mockResolvedValue(wallet(state, waiting));
      step({ status: 'signed' });
      await press(WALLET);

      const isSaved = kind === 'success';
      await waitFor(() => expect(isSaved ? saved : failed).toHaveBeenCalled());
      expect(isSaved ? failed : saved).not.toHaveBeenCalled();
      if (said) expect(saved).toHaveBeenCalledWith(said);
      saved.mockRestore();
      failed.mockRestore();
    });

    it('sends the refused part of a big loan again', async () => {
      api.getPayout.mockResolvedValue({
        ...wallet('pending', 'part_refused'),
        partPaidKobo: 1_000_000_000,
        partRefusedKobo: 500_000_000,
      });
      api.payFromWallet.mockResolvedValue(wallet('pending', 'sending'));
      step({ status: 'signed' });

      expect(
        await screen.findByText(
          /has ₦ 10,000,000 of this loan\. The bank refused the other ₦ 5,000,000/,
        ),
      ).toBeInTheDocument();
      expect(button('Cancel this loan')).not.toBeInTheDocument();
      await press('Send the rest again');
      await waitFor(() =>
        expect(api.payFromWallet).toHaveBeenCalledWith('loan-1'),
      );
    });

    it('shows what a running loan cost, and when the bank took it back', async () => {
      api.getPayout.mockResolvedValue({
        ...wallet('paid', 'reversed'),
        partRefusedKobo: 25_000_000,
      });
      step({ status: 'active' });

      expect(await screen.findByText('₦ 250,250')).toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(
        /The bank returned ₦\s250,000 .* No repayment is taken/,
      );
    });

    it('says on a new loan that the wallet pays, with the fee', async () => {
      api.walletFee.mockResolvedValue(25_000);
      show(NewLoanPage);
      expect(
        await screen.findByText(/pays a ₦ 250 transfer fee/),
      ).toBeInTheDocument();
      type('Amount', '500,000');
      expect(screen.getByText('₦ 500,250')).toBeInTheDocument();
    });

    it('does not say so on a new loan when the wallet is not used', async () => {
      show(NewLoanPage);
      await waitFor(() => expect(api.walletFee).toHaveBeenCalled());
      expect(screen.queryByText(/SparkPay wallet/)).toBeNull();
    });

    it('still takes a loan out of payroll that was put there before', async () => {
      api.getPayout.mockResolvedValue({
        payout: { method: 'next_payroll', state: 'pending', period: NEXT },
        waiting: 'waiting_for_payroll',
        paysFromWallet: true,
      });
      step({ status: 'signed' });

      expect(
        await screen.findByText(/It will be paid with the/),
      ).toBeInTheDocument();
      expect(button('Take it out of payroll')).toBeInTheDocument();
      expect(button(WALLET)).not.toBeInTheDocument();
    });

    it('shows no button to somebody who can only look', async () => {
      api.getPayout.mockResolvedValue(wallet('waiting', 'wallet_short'));
      step({ status: 'signed' }, false);
      await screen.findByText(/not enough money/);

      expect(button(WALLET)).not.toBeInTheDocument();
      expect(button('Cancel this loan')).not.toBeInTheDocument();
    });
  });

  it('records a payment made outside SparkPay', async () => {
    const onDone = jest.fn();
    renderWithStore(<PaidOutsideForm loan={loan} onDone={onDone} />);
    await press('Record payment');
    expect(api.paidOutside).not.toHaveBeenCalled();
    type('Date paid', '2027-03-02');
    type('How you paid it', 'Bank transfer');
    await press('Record payment');

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(api.paidOutside).toHaveBeenCalledWith('loan-1', {
      paidOn: '2027-03-02',
      outsideMethod: 'Bank transfer',
      reference: undefined,
    });
  });

  it('starts a loan for an employee', async () => {
    api.createLoan.mockResolvedValue({ id: 'loan-9' });
    show(NewLoanPage);
    await press('Create loan');
    expect(api.createLoan).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Pick Tunde/ }));
    type('Amount', '500,000');
    type('Monthly repayment', '100,000');
    await press('Create loan');

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/staff-loans/loan-9'),
    );
    expect(api.createLoan).toHaveBeenCalledWith({
      employeeId: 'employee-1',
      principalKobo: 50_000_000,
      instalmentKobo: 10_000_000,
      startMonth: NEXT.month,
      startYear: NEXT.year,
      reason: undefined,
    });
  });

  it('warns before a loan is made that nobody can sign it', async () => {
    const words = /Loan agreements cannot be signed for your company yet/;
    const { unmount } = show(NewLoanPage);
    await waitFor(() => expect(api.canSign).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(words)).toBeNull();
    unmount();

    api.canSign.mockResolvedValue(false);
    show(NewLoanPage);
    expect(await screen.findByText(words)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create loan' })).toBeEnabled();
  });

  it('saves the rules, and an empty amount means no limit', async () => {
    api.savePolicy.mockImplementation(async (saved) => saved);
    show(SettingsPage);
    const second = 'Two people approve loans above (empty for never)';
    await screen.findByLabelText(second);
    type(second, '1,000,000');
    type('Most months to repay', '2');
    await press('Save settings');
    expect(
      screen.getByText('This is less than the fewest months.'),
    ).toBeInTheDocument();
    type('Most months to repay', '24');
    await press('Save settings');

    await waitFor(() =>
      expect(api.savePolicy).toHaveBeenCalledWith({
        ...policy,
        maxTermMonths: 24,
        secondApproverAboveKobo: 100_000_000,
      }),
    );
  });

  it('shows loan amounts in Approvals only to people who see payroll', () => {
    const request = {
      id: 'r1',
      type: 'staff_loan',
      status: 'pending',
      subjectId: 'loan-1',
      employee: { firstname: 'Tunde', lastname: 'Bello' },
      createdAt: '2027-03-01T10:00:00.000Z',
      waitingOn: 'hr',
      steps: [],
    } as unknown as ApprovalRequest;
    const details = (administrator: Administrator) =>
      renderWithStore(
        <ApprovalDetails request={request} canDecide onDecided={jest.fn()} />,
        { user, administrator },
      );
    const { unmount } = details(admin('write', 'Employee'));
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    unmount();
    details(admin('read'));

    expect(screen.getByRole('link', { name: 'Open the loan' })).toHaveAttribute(
      'href',
      '/staff-loans/loan-1',
    );
  });
});
