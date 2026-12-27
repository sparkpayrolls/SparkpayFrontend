import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { FinalPayStatement } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { HrNotice } from '../HrPage/hr-page.component';
import { FormError } from '../Shared/form-error.component';
import { money, statementWords } from './final-pay.helpers';
import { MoneyRows } from './final-pay-figures.component';
import { openPaper } from './open-paper';

const toRow = ({
  label,
  detail,
  amountKobo,
}: {
  label: string;
  detail: string | null;
  amountKobo: number;
}) => ({ label, note: detail || '', amount: money(amountKobo) });

/** What payroll really paid, as a PDF the leaver signs for (M07-04). */
export const StatementSection = ({
  exitId,
  canWrite,
}: {
  exitId: string;
  canWrite: boolean;
}) => {
  const [statement, setStatement] = useState<FinalPayStatement | null>(null);
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatement(await $api.exit.getStatement(exitId));
    } catch (error) {
      setFailure({ error, title: 'Statement not loaded' });
    }
  }, [exitId]);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (title: string, action: () => Promise<void>) => {
    setBusy(true);
    setFailure(undefined);
    try {
      await action();
    } catch (error) {
      setFailure({ error, title });
    } finally {
      setBusy(false);
    }
  };
  const send = () =>
    run('Statement not sent', async () => {
      setStatement(await $api.exit.sendStatement(exitId));
      toast.success('Statement ready for the company to sign');
    });
  const open = () =>
    run('Statement not opened', () => openPaper(exitId, 'final-pay/statement'));

  const isReady = statement?.state === 'ready';
  const canOpen = isReady || statement?.state === 'sent';

  return (
    <section aria-label="Final pay statement" className="onboarding-fields">
      <h3>Final pay statement</h3>
      {statement && <p role="status">{statementWords(statement)}</p>}
      {isReady &&
        statement.figures?.payments.map((payment, index) => (
          <MoneyRows
            key={index}
            label="What payroll paid"
            rows={payment.lines.map(toRow)}
            total={{ label: 'Paid', amount: money(payment.netKobo) }}
          />
        ))}
      {isReady && !!statement.figures?.notPaid.length && (
        <>
          <HrNotice tone="problem">
            Payroll did not pay these. The statement says so, and tells them to
            ask you how they will be paid.
          </HrNotice>
          <MoneyRows
            label="Not paid"
            rows={statement.figures.notPaid.map(toRow)}
          />
        </>
      )}
      <FormError error={failure?.error} title={failure?.title || ''} />
      {canOpen && (
        <div className="onboarding__actions">
          <Button label="Open statement" onClick={open} disabled={busy} />
          {isReady && canWrite && (
            <Button
              label="Send to sign"
              primary
              onClick={send}
              showSpinner={busy}
              disabled={busy}
            />
          )}
          {statement?.request && (
            <Link href={`/employees/letters/${statement.request.letterId}`}>
              <a className="onboarding-link">
                {statement.request.status === 'awaiting_company'
                  ? 'Sign it for the company'
                  : 'See its progress'}
              </a>
            </Link>
          )}
        </div>
      )}
    </section>
  );
};
