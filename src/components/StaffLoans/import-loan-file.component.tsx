import { useState } from 'react';
import { $api } from 'src/api';
import { StaffLoanImportRow } from 'src/api/types';
import { saveCsv } from 'src/helpers/save-csv';
import { Button } from '../Button/Button.component';
import { HrNotice } from '../HrPage/hr-page.component';
import { FileField, isAccepted } from '../Input/file-field.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { FormError } from '../Shared/form-error.component';
import { TableV2 } from '../Table/Table.component';
import {
  IMPORT_HEADERS,
  ImportDraft,
  problemWords,
  readDraft,
  readImportFile,
  warningWords,
} from './staff-loan.helpers';

const FILE_KINDS = '.csv,.xlsx,.xls';
/** How many the server takes at once. */
const AT_ONCE = 100;

type Line = { row: number; email: string; ok: boolean; words: string };
type Ready = { line: number; email: string; loan: StaffLoanImportRow };

const template = () =>
  saveCsv({
    filename: 'existing-loans-template.csv',
    csv: `${IMPORT_HEADERS.join(
      ',',
    )}\nname@company.com,500000,300000,100000,2027-04,2026-11-02\n`,
  });

/** Rows we can send, and what is wrong with the others. */
const sortDrafts = (drafts: ImportDraft[]) => {
  const ready: Ready[] = [];
  const bad: Line[] = [];
  drafts.forEach((draft, index) => {
    // row 1 of the file is the column names
    const line = index + 2;
    const email = draft.employeeEmail;
    const { row, problems } = readDraft(draft);
    if (row) ready.push({ line, email, loan: row });
    else {
      const words = Object.values(problems).join(' ');
      bad.push({ row: line, email, ok: false, words });
    }
  });

  return { ready, bad };
};

export const ImportLoanFile = () => {
  const [file, setFile] = useState<File | null>(null);
  const [drafts, setDrafts] = useState<ImportDraft[]>([]);
  const [lines, setLines] = useState<Line[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (chosen: File | null) => {
    setFile(chosen);
    setDrafts([]);
    setLines(null);
    setSaved(false);
    setProblem('');
    setFailure(null);
    if (!chosen || !isAccepted(chosen, FILE_KINDS)) return;
    try {
      const rows = await readImportFile(chosen);
      if (rows.length) setDrafts(rows);
      else setProblem('There are no loans in this file.');
    } catch {
      setProblem('We could not read this file. Save it as CSV and try again.');
    }
  };

  const send = async (check: boolean) => {
    setBusy(true);
    setFailure(null);
    const { ready, bad } = sortDrafts(drafts);
    const done = [...bad];
    try {
      for (let at = 0; at < ready.length; at += AT_ONCE) {
        const part = ready.slice(at, at + AT_ONCE);
        const results = await $api.staffLoan.importLoans(
          part.map(({ loan }) => loan),
          check,
        );
        results.forEach((result, index) =>
          done.push({
            row: part[index].line,
            email: part[index].email,
            ok: result.ok,
            words: result.ok
              ? warningWords(result.warnings)
              : problemWords(result.problems),
          }),
        );
      }
    } catch (error) {
      setFailure(error);
    } finally {
      // after a failure this still shows the part that went through
      setLines(done.sort((a, b) => a.row - b.row));
      setSaved(!check);
      setBusy(false);
    }
  };

  const good = (lines ?? []).filter(({ ok }) => ok).length;
  const toRead = (lines ?? []).filter(({ words }) => words);

  return (
    <OnboardingCard
      title="From a file"
      note="One row for each loan. Months look like 2027-04 and dates like 2026-11-02."
      aside={
        <button type="button" className="onboarding-link" onClick={template}>
          Download template
        </button>
      }
    >
      <div className="onboarding-fields">
        <FileField
          id="loans_file"
          label="CSV or Excel file"
          accept={FILE_KINDS}
          hint="a CSV or Excel file"
          file={file}
          status={lines ? 'checked' : 'not checked yet'}
          problem={problem}
          disabled={busy}
          onChange={onFile}
        />
        <FormError
          error={failure}
          title={saved ? 'Some loans were not brought in' : 'File not checked'}
        />
        {lines && (
          <HrNotice>
            {saved
              ? `${good} of ${drafts.length} loans brought in.`
              : `${good} of ${drafts.length} loans can be brought in.`}
            {good < drafts.length &&
              ' Fix the others and use the same file again: a loan is never brought in twice.'}
          </HrNotice>
        )}
        {toRead.length > 0 && (
          <TableV2>
            <thead>
              <tr>
                <th>Row</th>
                <th>Employee</th>
                <th>What to know</th>
              </tr>
            </thead>
            <tbody>
              {toRead.map(({ row, email, ok, words }) => (
                <tr key={row}>
                  <td>{row}</td>
                  <td>{email}</td>
                  <td>
                    <span className={ok ? undefined : 'hr-table__problem'}>
                      {words}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableV2>
        )}
        <div className="onboarding__actions">
          <Button
            label="Check file"
            disabled={!drafts.length || busy}
            onClick={() => send(true)}
          />
          <Button
            label="Bring in loans"
            primary
            showSpinner={busy}
            disabled={busy || saved || !good}
            onClick={() => send(false)}
          />
        </div>
      </div>
    </OnboardingCard>
  );
};
