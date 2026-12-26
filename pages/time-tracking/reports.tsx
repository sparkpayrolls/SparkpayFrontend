import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { TimeReport as Report } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { FormError } from '@/components/Shared/form-error.component';
import { LiveTimers } from '@/components/TimeTracking/live-timers.component';
import { TimeReport } from '@/components/TimeTracking/time-report.component';
import {
  addDays,
  dayOf,
  mondayOf,
} from '@/components/TimeTracking/timesheet.helpers';

type Days = { from: string; to: string };

const quickChoices = (): { label: string; days: Days }[] => {
  const today = dayOf(new Date());
  const monday = mondayOf(today);
  const first = `${today.slice(0, 8)}01`;
  const lastMonthEnd = addDays(first, -1);

  return [
    { label: 'This week', days: { from: monday, to: today } },
    {
      label: 'Last week',
      days: { from: addDays(monday, -7), to: addDays(monday, -1) },
    },
    { label: 'This month', days: { from: first, to: today } },
    {
      label: 'Last month',
      days: { from: `${lastMonthEnd.slice(0, 8)}01`, to: lastMonthEnd },
    },
  ];
};

const save = ({ filename, csv }: { filename: string; csv: string }) => {
  const url = URL.createObjectURL(
    new Blob([csv], { type: 'text/csv;charset=utf-8' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const TimeReportsPage: NextPage = () => {
  const enabled = isFeatureOn('timeTracking');
  const [choices] = useState(quickChoices);
  const [days, setDays] = useState<Days>(choices[0].days);
  const [report, setReport] = useState<Report | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [version, setVersion] = useState(0);
  const { from, to } = days;
  // a date box is empty while it is being typed in
  const isReady = !!from && !!to;

  useEffect(() => {
    if (!enabled || !isReady) return;
    // an answer for days that are no longer chosen is dropped
    let isCurrent = true;
    setFailure(null);
    $api.timeTracking
      .getReport(from, to)
      .then((loaded) => {
        if (isCurrent) setReport(loaded);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          setSwitchedOff(true);
          return;
        }
        setFailure(error);
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, isReady, from, to, version]);

  const download = useCallback(async () => {
    setExporting(true);
    try {
      save(await $api.timeTracking.exportReport(from, to));
    } catch (error) {
      notifyError(error, 'File not downloaded');
    } finally {
      setExporting(false);
    }
  }, [from, to]);

  // other days stay out of sight while these load
  const shown =
    report && report.from === from && report.to === to ? report : null;
  const isEmpty = shown?.totalSeconds === 0 && !shown.missing.length;

  const dateBox = (name: keyof Days, label: string) => (
    <label className="ask-hr__field">
      {label}
      <input
        type="date"
        value={days[name]}
        onChange={({ target }) => setDays({ ...days, [name]: target.value })}
      />
    </label>
  );

  return (
    <DashboardLayout pageTitle="Live view and reports">
      <Head>
        <title>Time reports</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <div className="ask-hr">
          <Link href="/time-tracking">
            <a className="ask-hr__link">Back to projects</a>
          </Link>
          <LiveTimers />
          <h2 className="ask-hr__title">Report</h2>
          <div className="ask-hr__filters">
            {choices.map((choice) => (
              <Button
                key={choice.label}
                label={choice.label}
                aria-pressed={
                  choice.days.from === from && choice.days.to === to
                }
                primary={choice.days.from === from && choice.days.to === to}
                onClick={() => setDays(choice.days)}
              />
            ))}
          </div>
          <div className="ask-hr__filters">
            {dateBox('from', 'First day')}
            {dateBox('to', 'Last day')}
            <Button
              label="Download for a spreadsheet (CSV)"
              disabled={exporting || !shown || shown.totalSeconds === 0}
              onClick={download}
            />
          </div>
          <FormError error={failure} title="Report not loaded" />
          {!!failure && (
            <Button
              label="Try again"
              onClick={() => setVersion((count) => count + 1)}
            />
          )}
          {isReady && !shown && !failure && (
            <p role="status">Loading the report</p>
          )}
          {isEmpty && (
            <TableEmptyState text="Nobody tracked time on these days." />
          )}
          {shown && !isEmpty && <TimeReport report={shown} />}
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimeReportsPage, ['Employee', 'read']);
