import { ReactNode } from 'react';
import { FinalPay } from 'src/api/types';
import { HrNotice } from '../HrPage/hr-page.component';
import {
  BLOCK_WORDS,
  FinalPayRow,
  lineRows,
  money,
  NOTE_WORDS,
  totalRows,
} from './final-pay.helpers';

/** What it says, what it warns about, and what they get. */
export const FinalPayFigures = ({ pay }: { pay: FinalPay }) => (
  <>
    {pay.blocked && (
      <HrNotice tone="problem">{BLOCK_WORDS[pay.blocked]}</HrNotice>
    )}
    {pay.notes.map((note) => (
      <HrNotice
        key={note}
        tone={
          ['one_off_taxed_monthly', 'low_salary_no_tax'].includes(note)
            ? 'info'
            : 'problem'
        }
      >
        {NOTE_WORDS[note]}
      </HrNotice>
    ))}
    {pay.leaveAllowance?.text && (
      // M04-12: to read only; nothing is paid by itself
      <HrNotice>{pay.leaveAllowance.text}</HrNotice>
    )}
    {pay.lines.length > 0 && (
      <MoneyRows label="Lines" rows={lineRows(pay)} />
    )}
    {/* they count a missed line, which would then look paid */}
    {pay.totals && !pay.notes.includes('lines_missed') && (
      <MoneyRows
        label={pay.status === 'draft' ? 'What they will get' : 'As confirmed'}
        rows={totalRows(pay)}
        total={{ label: 'Net pay', amount: money(pay.totals.netKobo) }}
      />
    )}
  </>
);

export const MoneyRows = ({
  label,
  rows,
  total,
}: {
  label: string;
  rows: FinalPayRow[];
  total?: { label: string; amount: ReactNode };
}) => (
  <section aria-label={label}>
    <h3>{label}</h3>
    <dl className="final-pay-rows">
      {rows.map((row) => (
        <div key={row.label}>
          <dt>
            {row.label}
            {row.note && <small>{row.note}</small>}
          </dt>
          <dd>{row.amount}</dd>
        </div>
      ))}
      {total && (
        <div className="is-total">
          <dt>{total.label}</dt>
          <dd>{total.amount}</dd>
        </div>
      )}
    </dl>
  </section>
);
