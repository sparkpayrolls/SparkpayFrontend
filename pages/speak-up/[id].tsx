import classNames from 'classnames';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { SpeakUpReportDetails } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrFacts, HrNotice } from '@/components/HrPage/hr-page.component';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { ReportReply } from '@/components/SpeakUp/report-reply.component';
import {
  concernLabel,
  formatDay,
  REPORT_CHIPS,
  statusLabel,
} from '@/components/SpeakUp/speak-up.helpers';
import { StatusChip } from '@/components/StatusChip/status-chip.component';

const ReportPage: NextPage = () => {
  const enabled = isFeatureOn('speakUp');
  const id = useRouter().query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canAnswer = Util.canActivate([['Employee', 'write']], administrator);
  const [report, setReport] = useState<SpeakUpReportDetails | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setReport(await $api.speakUp.getReport(id));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Report not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  return (
    <DashboardLayout pageTitle="Report">
      <Head>
        <title>Speak Up report</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this report." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && report && (
        <PageFrame
          back={{ href: '/speak-up', label: 'Reports' }}
          title={concernLabel(report.concern)}
          note="From someone who did not give their name"
        >
          <HrNotice>
            {report.toContact
              ? 'The reporter chose you as the independent contact, so only you can see this.'
              : 'Only the account owner and the people who handle grievances can see this.'}
          </HrNotice>
          <div className="onboarding__columns">
            <aside className="onboarding__stack is-side">
              <OnboardingCard title="Details">
                <HrFacts
                  items={[
                    {
                      label: 'Status',
                      value: (
                        <StatusChip
                          status={REPORT_CHIPS[report.status]}
                          label={statusLabel(report.status)}
                        />
                      ),
                    },
                    { label: 'Received', value: formatDay(report.receivedOn) },
                    {
                      label: 'Last message',
                      value: formatDay(report.lastMessageOn),
                    },
                  ]}
                />
              </OnboardingCard>
            </aside>
            <div className="onboarding__stack">
              <ul className="hr-thread" aria-label="Messages">
                {report.messages.map((message, index) => (
                  <li
                    // messages are only ever added at the end
                    key={index}
                    className={classNames({
                      'is-hr': message.from === 'hr',
                      'is-note': message.note,
                    })}
                  >
                    <header>
                      <strong>
                        {message.from === 'reporter'
                          ? 'Reporter'
                          : message.author || 'HR'}
                      </strong>
                      <time dateTime={message.on}>{formatDay(message.on)}</time>
                    </header>
                    {message.note && (
                      <p className="hr-thread__private">
                        Private note, not seen by the reporter
                      </p>
                    )}
                    <p>{message.body}</p>
                  </li>
                ))}
              </ul>
              {canAnswer && (
                <OnboardingCard title="Answer">
                  <ReportReply reportId={report.id} onSaved={setReport} />
                </OnboardingCard>
              )}
            </div>
          </div>
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ReportPage, ['Employee', 'read']);
