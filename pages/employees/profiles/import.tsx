import Head from 'next/head';
import type { NextPage } from 'next';
import { ChangeEvent, useState } from 'react';
import * as XLSX from 'xlsx';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { EmploymentProfileImportReport } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { Button } from '@/components/Button/Button.component';
import { TableV2 } from '@/components/Table/Table.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  IMPORT_TEMPLATE_HEADERS,
  importSummary,
} from '@/components/EmploymentProfile/employment-profile.helpers';

/** A spreadsheet is turned into CSV text in the browser; CSV is sent as it is. */
const readAsCsv = async (file: File): Promise<string> => {
  if (/\.xlsx?$/i.test(file.name)) {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return sheet ? XLSX.utils.sheet_to_csv(sheet, { blankrows: false }) : '';
  }

  return file.text();
};

const downloadTemplate = () => {
  const blob = new Blob([`${IMPORT_TEMPLATE_HEADERS.join(',')}\n`], {
    type: 'text/csv',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'employment-details-template.csv';
  link.click();
  URL.revokeObjectURL(link.href);
};

const ImportEmploymentProfilesPage: NextPage = () => {
  const enabled = isFeatureOn('employmentProfiles');
  const [csv, setCsv] = useState('');
  const [fileName, setFileName] = useState('');
  const [report, setReport] = useState<EmploymentProfileImportReport | null>(
    null,
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setReport(null);
    setError('');
    if (!file) return;
    try {
      setCsv(await readAsCsv(file));
      setFileName(file.name);
    } catch {
      setCsv('');
      setError('We could not read that file. Save it as CSV and try again.');
    }
  };

  const send = async (dryRun: boolean) => {
    setBusy(true);
    setError('');
    try {
      setReport(await $api.employmentProfile.importProfiles(csv, dryRun));
    } catch {
      setError('We could not check the file. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Import employment details">
      <Head>
        <title>Import employment details</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div className="employment-profiles-import">
          <h1>Import employment details</h1>
          <p>
            One row per employee. Find each person by employeeEmail or
            employeeId, and their line manager by managerEmail or
            managerEmployeeId. Dates are YYYY-MM-DD. A blank cell keeps what is
            already saved. If any row has a problem, nothing is saved.
          </p>
          <Button label="Download template" onClick={downloadTemplate} />
          <div>
            <label htmlFor="profiles_file">CSV or Excel file</label>
            <input
              id="profiles_file"
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={onFile}
            />
            {fileName && <p>{fileName}</p>}
          </div>
          <Button
            label="Check file"
            disabled={!csv || busy}
            onClick={() => send(true)}
          />
          <Button
            label="Import"
            primary
            disabled={!csv || busy}
            showSpinner={busy}
            onClick={() => send(false)}
          />
          {error && (
            <p className="text__danger" role="alert">
              {error}
            </p>
          )}
          {report && <p role="status">{importSummary(report)}</p>}
          {report && report.errors.length > 0 && (
            <TableV2>
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Column</th>
                  <th>Problem</th>
                </tr>
              </thead>
              <tbody>
                {report.errors.map((rowError, index) => (
                  <tr key={`${rowError.row}-${rowError.column}-${index}`}>
                    <td>{rowError.row}</td>
                    <td>{rowError.column || ''}</td>
                    <td>{rowError.message}</td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ImportEmploymentProfilesPage, ['Employee', 'write']);
