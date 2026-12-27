import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { TimeReport as Report } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { saveCsv } from 'src/helpers/save-csv';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  HrSection,
  TimeTrackingFrame,
} from '@/components/HrPage/hr-page.component';
import { InputV2 } from '@/components/Input/Input.component';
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
      saveCsv(await $api.timeTracking.exportReport(from, to));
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
    <InputV2
      label={label}
      id={`report_${name}`}
      labelFor={`report_${name}`}
      type="date"
      required
      value={days[name]}
      onChange={({ target }) => setDays({ ...days, [name]: target.value })}
    />
  );

  return (
    <DashboardLayout pageTitle="Time reports">
      <Head>
        <title>Time reports</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <TimeTrackingFrame tab="reports">
          <LiveTimers />
          <HrSection
            title="Hours"
            aside={
              <button
                type="button"
                className="onboarding-link"
                disabled={exporting || !shown || shown.totalSeconds === 0}
                onClick={download}
              >
                Download CSV
              </button>
            }
          >
            <div className="hr-period">
              <div className="hr-period__quick" role="group" aria-label="Days">
                {choices.map((choice) => (
                  <button
                    key={choice.label}
                    type="button"
                    aria-pressed={
                      choice.days.from === from && choice.days.to === to
                    }
                    onClick={() => setDays(choice.days)}
                  >
                    {choice.label}
                  </button>
                ))}
              </div>
              <div className="onboarding-fields hr-period__days">
                {dateBox('from', 'First day')}
                {dateBox('to', 'Last day')}
              </div>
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
              <TableEmptyState text="Nobody tracked time on these days" />
            )}
            {shown && !isEmpty && <TimeReport report={shown} />}
          </HrSection>
        </TimeTrackingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TimeReportsPage, ['Employee', 'read']);
