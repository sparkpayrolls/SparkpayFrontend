import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  PaginationMeta,
  Ticket,
  TicketFigures as Figures,
} from 'src/api/types';
import { notifyError, notifyLoadError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { useAppSelector } from 'src/redux/hooks';
import {
  firstReplyLabel,
  STATUS_OPTIONS,
  statusLabel,
  TOPIC_OPTIONS,
  topicLabel,
} from '@/components/AskHr/ask-hr.helpers';
import { Options } from '@/components/AskHr/options.component';
import { TicketFigures } from '@/components/AskHr/ticket-figures.component';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

type Params = {
  page: number;
  limit: number;
  view?: string;
  status?: string;
  topic?: string;
};

const FILTERS = [
  {
    name: 'view',
    label: 'Show',
    all: 'All requests',
    options: [
      { value: 'mine', label: 'Given to me' },
      { value: 'overdue', label: 'Past the reply target' },
    ],
  },
  {
    name: 'status',
    label: 'Status',
    all: 'All statuses',
    options: STATUS_OPTIONS,
  },
  { name: 'topic', label: 'Topic', all: 'All topics', options: TOPIC_OPTIONS },
] as const;

const AskHrPage: NextPage = () => {
  const enabled = isFeatureOn('askHr');
  const administrator = useAppSelector((state) => state.administrator);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [figures, setFigures] = useState<Figures | null>(null);
  const [params, setParams] = useState<Params>({ page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a filter that has since changed is dropped
    let current = true;
    setLoading(true);
    setFailed(false);
    $api.ticket
      .getTickets(params)
      .then((res) => {
        if (!current) return;
        setTickets(res.data);
        setMeta(res.meta);
      })
      .catch((error) => {
        if (!current) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setSwitchedOff(true);
          return;
        }
        setTickets([]);
        setMeta(undefined);
        setFailed(true);
        notifyError(error, 'Requests not loaded');
      })
      .finally(() => current && setLoading(false));

    return () => {
      current = false;
    };
  }, [enabled, params, attempt]);

  const loadFigures = useCallback(async () => {
    try {
      setFigures(await $api.ticket.getFigures());
    } catch (error) {
      // the list says it when the whole feature is off
      if (HttpError.parse(error).status !== 404) {
        notifyLoadError(error, 'Figures not loaded');
      }
    }
  }, []);

  useEffect(() => {
    if (enabled) loadFigures();
  }, [enabled, loadFigures]);

  const filtered = !!(params.view || params.status || params.topic);

  return (
    <DashboardLayout pageTitle="Ask HR">
      <Head>
        <title>Ask HR</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <div className="ask-hr">
          {figures && <TicketFigures figures={figures} />}
          <div className="ask-hr__filters">
            {FILTERS.map(({ name, label, all, options }) => (
              <label key={name} className="ask-hr__field">
                {label}
                <select
                  value={params[name] || ''}
                  onChange={(e) => {
                    const { value } = e.target;
                    setParams((now) => ({
                      ...now,
                      page: 1,
                      [name]: value || undefined,
                    }));
                  }}
                >
                  <option value="">{all}</option>
                  <Options options={[...options]} />
                </select>
              </label>
            ))}
            {administrator?.isRoot && (
              <Button label="Settings" element="a" href="/ask-hr/settings" />
            )}
          </div>
          <TableLayout title="Requests">
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Employee</th>
                  <th>Topic</th>
                  <th>Status</th>
                  <th>Given to</th>
                  <th>First reply</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>
                      <Link href={`/ask-hr/${ticket.id}`}>
                        <a className="ask-hr__link">{ticket.subject}</a>
                      </Link>
                    </td>
                    <td>{personName(ticket.employee)}</td>
                    <td>{topicLabel(ticket.topic)}</td>
                    <td>{statusLabel(ticket.status)}</td>
                    <td>{ticket.assignedTo?.name || 'Nobody yet'}</td>
                    <td className={ticket.overdue ? 'text__danger' : undefined}>
                      {firstReplyLabel(ticket)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the requests." />
              <Button
                label="Try again"
                onClick={() => setAttempt((count) => count + 1)}
              />
            </div>
          )}
          {!loading && !failed && tickets.length === 0 && (
            <TableEmptyState
              text={
                filtered
                  ? 'No requests match these filters.'
                  : 'Nobody has asked HR anything yet.'
              }
            />
          )}
          <Pagination
            meta={meta}
            perPageItems={['20', '50', '100']}
            refresh={({ page, perPage }) =>
              setParams((now) => ({
                ...now,
                page: Number(page) || 1,
                limit: Number(perPage) || now.limit,
              }))
            }
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(AskHrPage, ['Employee', 'read']);
