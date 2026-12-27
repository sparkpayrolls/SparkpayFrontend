import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import classNames from 'classnames';
import {
  OnboardingCard,
  PageFrame,
} from '@/components/Onboarding/onboarding-frame.component';
import { HrFacts, HrNotice } from '@/components/HrPage/hr-page.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { GrievanceStage, TicketDetails } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import {
  administratorName,
  firstReplyLabel,
  formatTime,
  STAGE_OPTIONS,
  statusLabel,
  TICKET_CHIPS,
  topicLabel,
} from '@/components/AskHr/ask-hr.helpers';
import { Options } from '@/components/AskHr/options.component';
import { TicketReply } from '@/components/AskHr/ticket-reply.component';
import { useAdministrators } from '@/components/AskHr/use-administrators';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { openInNewTab } from '@/components/HrDocument/hr-document.helpers';

const TicketPage: NextPage = () => {
  const enabled = isFeatureOn('askHr');
  const id = useRouter().query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canAnswer = Util.canActivate([['Employee', 'write']], administrator);
  const administrators = useAdministrators(
    enabled &&
      canAnswer &&
      Util.canActivate([['Administrator', 'read']], administrator),
  );
  const [ticket, setTicket] = useState<TicketDetails | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setTicket(await $api.ticket.getTicket(id));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Request not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const run = async (title: string, action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(error, title);
    } finally {
      setBusy(false);
    }
  };

  const assign = (administratorId: string | null) =>
    run('Request not given to this person', async () =>
      setTicket(await $api.ticket.assign(id as string, administratorId)),
    );
  const setStage = (stage: GrievanceStage) =>
    run('Stage not changed', async () =>
      setTicket(await $api.ticket.setStage(id as string, stage)),
    );
  const openFile = (fileId: string) =>
    run('File not opened', () =>
      openInNewTab(() => $api.ticket.getFileLink(id as string, fileId)),
    );

  // someone who cannot list administrators can still take a request
  const people = administrators.map((person) => ({
    value: person.id,
    label: administratorName(person),
  }));
  const owner = ticket?.assignedTo;
  if (owner && !people.some(({ value }) => value === owner.id)) {
    people.push({ value: owner.id, label: owner.name });
  }

  return (
    <DashboardLayout pageTitle="Ask HR">
      <Head>
        <title>Request to HR</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this request." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && ticket && (
        <PageFrame
          back={{ href: '/ask-hr', label: 'Requests' }}
          title={ticket.subject}
          note={`${personName(ticket.employee)} · ${topicLabel(
            ticket.topic,
          )} · ${formatTime(ticket.createdAt)}`}
          action={
            canAnswer && (
              <Link href={`/ask-hr/${ticket.id}/export`}>
                <a className="onboarding-link">Export for legal review</a>
              </Link>
            )
          }
        >
          {ticket.topic === 'grievance' && (
            <HrNotice>
              Only the account owner and the people they have chosen can see
              this grievance.
            </HrNotice>
          )}
          <div className="onboarding__columns">
            <aside className="onboarding__stack is-side">
              <OnboardingCard title="Details">
                <HrFacts
                  items={[
                    {
                      label: 'Status',
                      value: (
                        <StatusChip
                          status={TICKET_CHIPS[ticket.status]}
                          label={statusLabel(ticket.status)}
                        />
                      ),
                    },
                    {
                      label: 'First reply',
                      value: (
                        <span
                          className={
                            ticket.overdue ? 'text__danger' : undefined
                          }
                        >
                          {firstReplyLabel(ticket)}
                        </span>
                      ),
                    },
                    {
                      label: 'Was it helpful?',
                      value:
                        ticket.helpful === null
                          ? 'Not rated'
                          : ticket.helpful
                            ? 'Yes'
                            : 'No',
                    },
                  ]}
                />
                {canAnswer && (
                  <div className="onboarding-fields hr-side-fields">
                    <label className="ask-hr__field">
                      Given to
                      <select
                        value={owner?.id || ''}
                        disabled={busy}
                        onChange={(e) => assign(e.target.value || null)}
                      >
                        <option value="">Nobody yet</option>
                        <Options options={people} />
                      </select>
                    </label>
                    {administrator && owner?.id !== administrator.id && (
                      <button
                        type="button"
                        className="onboarding-link hr-add"
                        disabled={busy}
                        onClick={() => assign(administrator.id)}
                      >
                        Take this request
                      </button>
                    )}
                    {ticket.stage && (
                      <label className="ask-hr__field">
                        Stage (the employee is told)
                        <select
                          value={ticket.stage}
                          disabled={busy}
                          onChange={(e) =>
                            setStage(e.target.value as GrievanceStage)
                          }
                        >
                          <Options options={STAGE_OPTIONS} />
                        </select>
                      </label>
                    )}
                  </div>
                )}
              </OnboardingCard>
            </aside>
            <div className="onboarding__stack">
              <ul className="hr-thread" aria-label="Messages">
                {ticket.messages.map((message) => (
                  <li
                    key={message.id}
                    className={classNames({
                      'is-hr': message.from === 'hr',
                      'is-note': message.note,
                    })}
                  >
                    <header>
                      <strong>
                        {message.from === 'employee'
                          ? personName(ticket.employee)
                          : message.author || 'HR'}
                      </strong>
                      <time dateTime={message.at}>
                        {formatTime(message.at)}
                      </time>
                    </header>
                    {message.note && (
                      <p className="hr-thread__private">
                        Private note, not seen by the employee
                      </p>
                    )}
                    <p>{message.body}</p>
                    {message.file && (
                      <button
                        type="button"
                        className="onboarding-link"
                        disabled={busy}
                        onClick={() => openFile(message.file?.id as string)}
                      >
                        Open {message.file.filename}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {canAnswer && (
                <OnboardingCard title="Answer">
                  <TicketReply ticketId={ticket.id} onSaved={setTicket} />
                </OnboardingCard>
              )}
            </div>
          </div>
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(TicketPage, ['Employee', 'read']);
