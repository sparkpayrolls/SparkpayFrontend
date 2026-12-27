import Link from 'next/link';
import moment from 'moment';
import { HrBill } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { naira } from '../Claims/claim.helpers';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { IStatusChip } from '../types';

const STATUSES: Record<
  HrBill['status'],
  { chip: IStatusChip['status']; label: string }
> = {
  due: { chip: 'pending', label: 'Due' },
  charging: { chip: 'processing', label: 'Being taken' },
  paid: { chip: 'completed', label: 'Paid' },
  cancelled: { chip: 'cancelled', label: 'Cancelled' },
};

/** "₦200 for each of 50 employees, 15 of 30 days". */
export const lineWords = (
  { priceModel, amountKobo, days, daysInMonth }: HrBill['lines'][number],
  employees: number,
) => {
  const price =
    priceModel === 'per_employee'
      ? `${naira(amountKobo)} for each of ${employees} employee${
          employees === 1 ? '' : 's'
        }`
      : `${naira(amountKobo)} a month`;

  return days < daysInMonth ? `${price}, ${days} of ${daysInMonth} days` : price;
};

/** The day in Nigeria a moment falls on, as YYYY-MM-DD. */
export const lagosDay = (date: Date) =>
  new Date(date.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);

/** How the bill is, or was, paid. Nothing while SparkPay takes none itself. */
const paymentWords = (bill: HrBill): string => {
  if (bill.status === 'paid') {
    return `Paid${bill.paidOn ? ` on ${formatDay(bill.paidOn)}` : ''}${
      bill.paidFrom === 'wallet' ? ' from your SparkPay wallet' : ''
    }.`;
  }
  if (bill.status === 'cancelled') {
    return 'You owe nothing for this month.';
  }
  if (bill.status === 'charging') {
    return 'We are taking this from your SparkPay wallet.';
  }
  if (!bill.chargeOn) return '';
  if (bill.problem === 'wallet_short') {
    return 'There is not enough in your wallet. Add money and we will try again.';
  }
  if (bill.problem === 'payroll_first') {
    return 'We are waiting to take this from your SparkPay wallet, so that your payroll is not short.';
  }
  const day = lagosDay(new Date(bill.chargeOn));

  return day < lagosDay(new Date())
    ? 'We will take this from your SparkPay wallet soon.'
    : `We will take this from your SparkPay wallet on ${formatDay(day)}.`;
};

/** One month: what it is for, the total, and whether it is paid. */
export const HrBillCard = ({ bill }: { bill: HrBill }) => {
  const administrator = useAppSelector((state) => state.administrator);
  // the wallet, and the button that funds it, are on Transactions
  const canFund = Util.canActivate([['Transaction', 'read']], administrator);
  const isShort =
    bill.status === 'due' && !!bill.chargeOn && bill.problem === 'wallet_short';
  const words = paymentWords(bill);
  const { chip, label } = STATUSES[bill.status];

  return (
    <OnboardingCard
      title={moment(`${bill.month}-01`).format('MMMM YYYY')}
      aside={<StatusChip status={chip} label={label} />}
    >
      <dl className="hr-bill">
        {bill.lines.map((line, index) => (
          <div key={index}>
            <dt>
              {line.name}
              {line.kind === 'plan' && ' plan'}
              <span>{lineWords(line, bill.activeEmployees)}</span>
            </dt>
            <dd>{naira(line.totalKobo)}</dd>
          </div>
        ))}
        <div className="is-total">
          <dt>Total</dt>
          <dd>{naira(bill.totalKobo)}</dd>
        </div>
      </dl>
      {words && (
        <p className="hr-hint">
          {words}{' '}
          {isShort && canFund && (
            <Link href="/transactions">
              <a className="onboarding-link">Fund your wallet</a>
            </Link>
          )}
        </p>
      )}
    </OnboardingCard>
  );
};
