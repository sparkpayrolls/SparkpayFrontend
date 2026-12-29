import NiceModal from '@ebay/nice-modal-react';
import { ChangeEvent, useState } from 'react';
import { $api } from 'src/api';
import { LeaveUploadCheck, LeaveUploadKind, UploadFile } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { readAsDataUri } from '../HrDocument/hr-document.helpers';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import {
  countDays,
  rangeWords,
  saveBase64,
  sentence,
} from './leave-request.helpers';

const MAX_BYTES = 5 * 1024 * 1024;

const WORDS: Record<
  LeaveUploadKind,
  { title: string; intro: string; saved: (_count: number) => string }
> = {
  leave: {
    title: 'Upload leave',
    intro:
      'Record leave for many people at once. It is agreed straight away, as when you record it one by one. The same file twice does not make leave twice.',
    saved: (count) =>
      count === 1 ? '1 leave record saved' : `${count} leave records saved`,
  },
  balances: {
    title: 'Upload balances',
    intro:
      'Set how many days each person has left. Each change is saved as an adjustment with its reason, so every change stays in the history.',
    saved: (count) =>
      count === 1 ? '1 balance changed' : `${count} balances changed`,
  },
};

/** A problem with the chosen sheet, in words, or nothing. */
export const sheetProblem = (file: File) => {
  if (!/\.(xlsx|csv)$/i.test(file.name || '')) {
    return 'Choose an Excel (.xlsx) or CSV file.';
  }
  if (file.size > MAX_BYTES) return 'Choose a file of 5 MB or less.';
  if (!file.size) return 'This file is empty. Choose another one.';

  return undefined;
};

export const LeaveUploadModal = NiceModal.create(
  ({ kind }: { kind: LeaveUploadKind }) => (
    <ModalLayout title={WORDS[kind].title}>
      {(modal) => (
        <LeaveUpload
          kind={kind}
          onSaved={(check) => {
            modal.resolve(check);
            setTimeout(modal.hide, 10);
          }}
        />
      )}
    </ModalLayout>
  ),
);

/**
 * Download the template, check every row, show the wrong ones, and save
 * nothing until HR confirms (M04-09, M04-10).
 */
export const LeaveUpload = ({
  kind,
  onSaved,
}: {
  kind: LeaveUploadKind;
  // eslint-disable-next-line no-unused-vars
  onSaved(check: LeaveUploadCheck): void;
}) => {
  const [file, setFile] = useState<UploadFile | null>(null);
  const [problem, setProblem] = useState<string | undefined>();
  const [check, setCheck] = useState<LeaveUploadCheck | null>(null);
  const [error, setError] = useState<{ error: unknown; title: string }>();
  const [busy, setBusy] = useState<'template' | 'check' | 'confirm' | null>(
    null,
  );

  const template = async () => {
    setBusy('template');
    try {
      saveBase64(await $api.leave.getUploadTemplate(kind));
    } catch (thrown) {
      notifyError(thrown, 'Template not downloaded');
    } finally {
      setBusy(null);
    }
  };

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    setCheck(null);
    setError(undefined);
    setFile(null);
    if (!chosen) return;
    const found = sheetProblem(chosen);
    setProblem(found);
    if (found) return;
    setFile({ filename: chosen.name, data: await readAsDataUri(chosen) });
  };

  const run = async (step: 'check' | 'confirm') => {
    if (!file) {
      setProblem('Choose a file first.');
      return;
    }
    setBusy(step);
    setError(undefined);
    try {
      const answer = await $api.leave.upload(kind, step, file);
      setCheck(answer);
      if (step === 'confirm' && answer.applied) onSaved(answer);
    } catch (thrown) {
      setError({
        error: thrown,
        title: step === 'check' ? 'File not checked' : 'Nothing was saved',
      });
    } finally {
      setBusy(null);
    }
  };

  const ready = check && !check.applied && !check.errors.length && check.ready > 0;

  return (
    <div className="onboarding-fields">
      <p>{WORDS[kind].intro}</p>
      <ol className="leave-upload__steps">
        <li>
          <p className="leave-review__heading">Download the template</p>
          <Button
            label="Download the template"
            showSpinner={busy === 'template'}
            disabled={!!busy}
            onClick={template}
          />
        </li>
        <li>
          <label className="leave__field">
            Choose the filled in file
            <span className="leave__hint">Excel (.xlsx) or CSV, 5 MB at most.</span>
            <input
              type="file"
              accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-invalid={!!problem}
              onChange={choose}
            />
          </label>
          {problem && (
            <p className="text__danger" role="alert">
              {problem}
            </p>
          )}
        </li>
        <li>
          <p className="leave-review__heading">Check every row</p>
          <p className="leave__hint">Nothing is saved yet.</p>
          <Button
            label="Check the file"
            showSpinner={busy === 'check'}
            disabled={!!busy || !file}
            onClick={() => run('check')}
          />
        </li>
      </ol>

      <FormError error={error?.error} title={error?.title || ''} />

      {check && (
        <section aria-label="What the file holds" className="flex flex-col gap-3">
          <p>
            <strong>
              {check.errors.length
                ? `${check.errors.length === 1 ? '1 row needs' : `${check.errors.length} rows need`} fixing. Nothing was saved.`
                : check.applied
                ? WORDS[kind].saved(check.created ?? check.ready)
                : `${check.ready} of ${check.total} rows are ready to save.`}
            </strong>
          </p>
          {check.errors.length > 0 && (
            <table className="leave-upload__table">
              <caption className="leave__hint">
                Fix these rows in your file, then check it again. Row 1 is the
                heading row, so the numbers match your sheet.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Row</th>
                  <th scope="col">Column</th>
                  <th scope="col">What to fix</th>
                </tr>
              </thead>
              <tbody>
                {check.errors.map((row) => (
                  <tr key={`${row.row} ${row.column} ${row.message}`}>
                    <td>{row.row}</td>
                    <td>{row.column || '-'}</td>
                    <td>{sentence(row.message)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {check.skipped.length > 0 && (
            <div>
              <p className="leave-review__heading">Left out</p>
              <ul className="leave-upload__list">
                {check.skipped.map((row) => (
                  <li key={row.row}>{`Row ${row.row}: ${sentence(row.reason)}`}</li>
                ))}
              </ul>
            </div>
          )}
          {!check.errors.length && check.rows.length > 0 && (
            <div>
              <p className="leave-review__heading">
                {check.applied ? 'Saved' : 'Will be saved'}
              </p>
              <ul className="leave-upload__list">
                {check.rows.map((row) => (
                  <li key={row.row}>
                    {kind === 'leave'
                      ? `Row ${row.row}: ${personName(row.employee)}, ${
                          row.policyName
                        }, ${rangeWords(row.from || '', row.to || '')}, ${countDays(
                          row.days ?? 0,
                        )}`
                      : `Row ${row.row}: ${personName(row.employee)}, ${
                          row.policyName
                        } ${row.year}, ${countDays(row.daysLeft ?? 0)} left (${
                          (row.change ?? 0) > 0 ? '+' : ''
                        }${row.change ?? 0})`}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {ready && (
            <Button
              label={`Save ${check.ready === 1 ? '1 row' : `${check.ready} rows`}`}
              primary
              showSpinner={busy === 'confirm'}
              disabled={!!busy}
              onClick={() => run('confirm')}
            />
          )}
        </section>
      )}
    </div>
  );
};
