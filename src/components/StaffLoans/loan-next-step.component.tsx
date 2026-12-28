import NiceModal from '@ebay/nice-modal-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  StaffLoanDetails,
  StaffLoanPayout,
  StaffLoanReview,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '../Button/Button.component';
import { TableEmptyState } from '../EmptyState/table-emptystate.component';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { HrFacts } from '../HrPage/hr-page.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import {
  LoanDecision,
  LoanDecisionModal,
} from './loan-decision-modals.component';
import { LoanWalletCost } from './loan-wallet-cost.component';
import {
  loanMoney,
  payoutWait,
  periodLabel,
  statusLabel,
  termWarnings,
  termWords,
  walletPayoutWords,
} from './staff-loan.helpers';

type IStep = {
  loan: StaffLoanDetails;
  canWrite: boolean;
  onChange(): Promise<void>;
};

/** Runs one button at a time, and shows the loan again after it. */
const useSteps = ({ loan, onChange }: IStep) => {
  const [busy, setBusy] = useState(false);
  const run = async <T,>(
    work: () => Promise<T>,
    // eslint-disable-next-line no-unused-vars
    saved: string | ((result: T) => string),
    failure: string,
  ) => {
    setBusy(true);
    try {
      const result = await work();
      toast.success(typeof saved === 'string' ? saved : saved(result));
      await onChange();
    } catch (error) {
      notifyError(error, failure);
    } finally {
      setBusy(false);
    }
  };
  const open = (decision: LoanDecision, saved: string) =>
    NiceModal.show(LoanDecisionModal, { decision, loan }).then(() => {
      toast.success(saved);
      return onChange();
    });

  return { busy, run, open };
};

/** Loads one thing for a card, and can try again. Never shows an old key's. */
const useCard = <T,>(load: () => Promise<T>, key: string) => {
  const [data, setData] = useState<{ key: string; value: T } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    load()
      .then((value) => current && setData({ key, value }))
      .catch(() => current && setFailed(true));

    return () => {
      current = false;
    };
    // `load` is new on every render; the key says when to ask again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  return {
    data: data?.key === key ? data.value : null,
    failed,
    retry: () => setAttempt((count) => count + 1),
  };
};

const Failed = ({ text, onRetry }: { text: string; onRetry(): void }) => (
  <>
    <TableEmptyState text={text} />
    <Button label="Try again" onClick={onRetry} />
  </>
);

const approvals = ({ needsSecondApprover, approval }: StaffLoanReview) => {
  const given = (approval?.steps ?? []).filter(
    ({ status }) => status === 'approved',
  ).length;
  if (given) return `${given} so far, one more person needed`;

  return needsSecondApprover ? 'Two people must approve' : '';
};

/** The server asks for a version this page was loaded without. */
const hasNoVersion = (error: unknown) =>
  !!(error as HttpError).errors?.termsVersion;

/** A request: what HR needs to know, then yes, no or other terms. */
export const LoanRequestCard = (props: IStep) => {
  const { loan, canWrite, onChange } = props;
  const { busy, run, open } = useSteps(props);
  const {
    data: review,
    failed,
    retry,
  } = useCard(
    () => $api.staffLoan.getReview(loan.id),
    [
      loan.id,
      loan.principalKobo,
      loan.instalmentKobo,
      loan.startPeriod.month,
      loan.termsVersion,
    ].join(),
  );
  const approve = async () => {
    try {
      await $api.staffLoan.approve(loan.id, loan.termsVersion);
    } catch (error) {
      const { status } = error as HttpError;
      if (status !== 409 && !hasNoVersion(error)) throw error;
      // the loan moved on after this page loaded it, so show it as it is now
      await onChange();
      retry();
      throw hasNoVersion(error)
        ? new HttpError(
            'This page was out of date, so we loaded the request again. Read the terms, then decide.',
            status,
            {},
          )
        : error;
    }
  };
  const problems = termWords(review?.problems ?? []);
  const warnings = termWarnings(review?.warnings ?? []);

  return (
    <OnboardingCard title="Decide this request">
      {failed && (
        <Failed text="We could not check their pay." onRetry={retry} />
      )}
      {review && (
        <div className="onboarding__stack">
          <HrFacts
            items={[
              {
                label: 'Usual monthly pay',
                value:
                  review.usualNetPayKobo !== null &&
                  loanMoney(review.usualNetPayKobo),
              },
              {
                label: 'Other deductions planned',
                value:
                  review.otherDeductionsKobo > 0 &&
                  loanMoney(review.otherDeductionsKobo),
              },
              {
                label: 'Share of pay taken, with this',
                value: review.shareOfPay !== null && `${review.shareOfPay}%`,
              },
              {
                label: 'Most that can be taken a month',
                value:
                  review.usualNetPayKobo !== null &&
                  loanMoney(review.limitKobo),
              },
              {
                label: 'Earlier loans',
                value: review.earlierLoans
                  .map(
                    ({ principalKobo, status }) =>
                      `${loanMoney(principalKobo)} (${statusLabel(status)})`,
                  )
                  .join(', '),
              },
              { label: 'Approvals', value: approvals(review) },
            ]}
          />
          {problems && <p className="text__danger">{problems}</p>}
          {warnings && <p>{warnings}</p>}
          {canWrite && (
            <>
              <Button
                label="Approve"
                primary
                disabled={busy}
                onClick={() =>
                  run(approve, 'Approval saved', 'Request not approved')
                }
              />
              <Button
                label="Change the terms"
                disabled={busy}
                onClick={() => open('requestTerms', 'Terms saved')}
              />
              <Button
                label="Decline"
                danger
                disabled={busy}
                onClick={() => open('decline', 'Request declined')}
              />
            </>
          )}
        </div>
      )}
    </OnboardingCard>
  );
};

/** The agreement, or new terms, on its way to being signed. */
export const LoanSignatureCard = (props: IStep) => {
  const { loan, canWrite } = props;
  const { busy, run, open } = useSteps(props);
  const { agreement } = loan;
  const isNew = loan.status === 'approved' && loan.origin !== 'import';
  const { data: payout } = useCard(
    async () => (isNew ? $api.staffLoan.getPayout(loan.id) : null),
    `${loan.id},${isNew}`,
  );
  if (!agreement) return null;

  const isOpen =
    !!agreement.requestId &&
    !['signed', 'declined', 'cancelled', 'expired'].includes(
      agreement.status ?? '',
    );
  const words = () => {
    if (!agreement.available) {
      return 'Signing is not switched on for your company, so this cannot be sent yet.';
    }
    if (agreement.status === 'declined')
      return 'The employee declined to sign.';
    if (agreement.status === 'expired') {
      return 'It was not signed in time.';
    }
    if (!isOpen) return 'It has not been sent yet.';

    return agreement.companySigned
      ? 'Your company has signed. Now waiting for the employee.'
      : 'Waiting for the person who signs for your company.';
  };

  return (
    <OnboardingCard
      title={loan.proposedTerms ? 'New terms to sign' : 'Agreement to sign'}
      note={
        loan.proposedTerms
          ? 'The old repayment carries on until both sides sign.'
          : 'Nothing is paid or taken until both sides sign.'
      }
    >
      <div className="onboarding__stack">
        <p>{words()}</p>
        {payout?.paysFromWallet && (
          <>
            <p>
              Once both sides sign, {loanMoney(loan.principalKobo)} goes from
              your SparkPay wallet to the employee.
            </p>
            <LoanWalletCost
              principalKobo={loan.principalKobo}
              feeKobo={payout.feeKobo ?? 0}
            />
          </>
        )}
        {isOpen && agreement.signBy && (
          <p>Sign by {formatDay(agreement.signBy)}</p>
        )}
        {isOpen && (
          <Link href={`/employees/letters/${agreement.requestId}`}>
            <a className="onboarding-link">Open the agreement</a>
          </Link>
        )}
        {canWrite && agreement.available && !isOpen && (
          <Button
            label={agreement.requestId ? 'Send it again' : 'Send to sign'}
            primary
            disabled={busy}
            onClick={() =>
              run(
                () => $api.staffLoan.sendAgreement(loan.id),
                'Sent to sign',
                'Not sent',
              )
            }
          />
        )}
        {canWrite && loan.status === 'approved' && (
          <Button
            label="Cancel this loan"
            danger
            disabled={busy}
            onClick={() => open('cancel', 'Loan cancelled')}
          />
        )}
      </div>
    </OnboardingCard>
  );
};

const payoutWords = (status: StaffLoanPayout) => {
  const { payout, waiting, paysFromWallet } = status;
  const isInPayroll =
    payout?.method === 'next_payroll' &&
    ['pending', 'releasing'].includes(payout.state);
  if (payout?.method === 'wallet' || (paysFromWallet && !isInPayroll)) {
    return walletPayoutWords(status);
  }
  if (payout?.state === 'pending') {
    return `It will be paid with the ${
      payout.period ? `${periodLabel(payout.period)} payroll` : 'next payroll'
    }. ${payoutWait(waiting)}`.trim();
  }
  if (payout?.state === 'releasing') return 'It is being taken out of payroll.';
  if (payout?.state === 'released') {
    return 'The last try was not paid. Choose again how to pay it.';
  }

  return 'Choose how the employee gets the money.';
};

/** A signed loan: the money goes out from the wallet, or with payroll. */
export const LoanPayoutCard = (props: IStep) => {
  const { loan, canWrite, onChange } = props;
  const { busy, run, open } = useSteps(props);
  const {
    data: status,
    failed,
    retry,
  } = useCard(() => $api.staffLoan.getPayout(loan.id), loan.id);
  const state = status?.payout?.state;
  const isInWallet = status?.payout?.method === 'wallet';
  const fromWallet = !!status?.paysFromWallet;
  const isPartRefused = status?.waiting === 'part_refused';
  const isWaiting = state === 'pending' || state === 'releasing';
  const payFromWallet = async () => {
    const now = await $api.staffLoan.payFromWallet(loan.id);
    retry();
    const isUnderWay = ['charging', 'sending'].includes(now.waiting ?? '');
    if (!now.paidOut && !isUnderWay) {
      throw new HttpError(walletPayoutWords(now), 409, {});
    }

    return now;
  };
  const pay = () =>
    run(
      payFromWallet,
      ({ paidOut }) => (paidOut ? 'Loan paid' : 'Payment started'),
      'Loan not paid yet',
    );
  const then = (work: () => Promise<void>) => async () => {
    await work();
    retry();
  };

  return (
    <OnboardingCard title="Pay out the loan">
      {failed && (
        <Failed text="We could not load the payout." onRetry={retry} />
      )}
      {status && (
        <div className="onboarding__stack">
          <p>{payoutWords(status)}</p>
          {(isInWallet ? isWaiting || fromWallet : fromWallet && !isWaiting) && (
            <LoanWalletCost
              principalKobo={loan.principalKobo}
              feeKobo={status.feeKobo ?? 0}
            />
          )}
          {canWrite && isPartRefused && (
            <Button
              label="Send the rest again"
              primary
              disabled={busy}
              onClick={pay}
            />
          )}
          {isWaiting && isInWallet && (
            <Button
              label="Check again"
              disabled={busy}
              onClick={() => {
                retry();
                onChange();
              }}
            />
          )}
          {canWrite && state === 'pending' && !isInWallet && (
            <Button
              label="Take it out of payroll"
              disabled={busy}
              onClick={() =>
                run(
                  then(() => $api.staffLoan.cancelPayout(loan.id)),
                  'Taken out of payroll',
                  'Not taken out of payroll',
                )
              }
            />
          )}
          {canWrite && !isWaiting && (
            <>
              {fromWallet && (
                <Button
                  label="Pay from your SparkPay wallet"
                  primary
                  disabled={busy}
                  onClick={pay}
                />
              )}
              {!fromWallet && (
                <Button
                  label="Pay with the next payroll"
                  primary
                  disabled={busy}
                  onClick={() =>
                    run(
                      then(() => $api.staffLoan.payInPayroll(loan.id)),
                      'Added to the next payroll',
                      'Not added to payroll',
                    )
                  }
                />
              )}
              {!fromWallet && (
                <Button
                  label="I have already paid it"
                  disabled={busy}
                  onClick={() => open('paidOutside', 'Payment recorded')}
                />
              )}
              <Button
                label="Cancel this loan"
                danger
                disabled={busy}
                onClick={() => open('cancel', 'Loan cancelled')}
              />
            </>
          )}
        </div>
      )}
    </OnboardingCard>
  );
};

/** A running loan that was paid from the wallet: what it cost. */
const LoanPaidCard = ({ loan }: { loan: StaffLoanDetails }) => {
  const { data: status } = useCard(
    () => $api.staffLoan.getPayout(loan.id),
    loan.id,
  );
  if (status?.payout?.method !== 'wallet') return null;

  return (
    <OnboardingCard title="Paid from your wallet">
      <div className="onboarding__stack">
        {status.waiting === 'reversed' && (
          <p role="status">
            The bank returned {loanMoney(status.partRefusedKobo ?? 0)} of this
            loan after it was paid. No repayment is taken while SparkPay checks
            it.
          </p>
        )}
        <LoanWalletCost
          principalKobo={loan.principalKobo}
          feeKobo={status.feeKobo ?? 0}
        />
      </div>
    </OnboardingCard>
  );
};

/** What this loan waits for now, and what a running one cost to pay. */
export const LoanNextStep = (props: IStep) => {
  const { status, agreement } = props.loan;
  if (status === 'requested') return <LoanRequestCard {...props} />;
  if (status === 'signed') return <LoanPayoutCard {...props} />;

  const isRunning = ['active', 'paused'].includes(status);

  return (
    <>
      {agreement && <LoanSignatureCard {...props} />}
      {isRunning && props.loan.origin !== 'import' && (
        <LoanPaidCard loan={props.loan} />
      )}
    </>
  );
};
