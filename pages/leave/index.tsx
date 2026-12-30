import NiceModal from '@ebay/nice-modal-react';
import { Drawer } from 'antd';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  ApprovalPerson,
  LeaveManagerAwayRow,
  LeaveRequest,
  LeaveRequestSummary,
  LeaveUploadCheck,
  PaginationMeta,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import {
  Dropdown,
  IconButton,
  Pages,
  SearchBox,
  TableMessage,
} from '@/components/Controls';
import { Icon } from '@/components/Icon/icon.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrNotice, LeaveFrame } from '@/components/HrPage/hr-page.component';
import { LEAVE_TYPE_OPTIONS } from '@/components/Leave/leave-policy.helpers';
import {
  daysText,
  LEAVE_PHASE_OPTIONS,
  longDay,
  rangeWords,
} from '@/components/Leave/leave-request.helpers';
import {
  LeaveAvatar,
  LeaveProgressWords,
  LeaveReview,
} from '@/components/Leave/leave-review.component';
import { LeaveUploadModal } from '@/components/Leave/leave-upload-modal.component';
import { RecordLeaveModal } from '@/components/Leave/record-leave-form.component';
import {
  StandInModal,
  StandInsModal,
} from '@/components/Leave/stand-in.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

/** The words under the progress: "1 of 2 approved", "Reminder sent today". */
const progressNote = (request: LeaveRequest) => {
  if (request.reminder?.sentToday) return 'Reminder sent today';
  if (request.status === 'pending' && request.totalSteps) {
    return `${request.approvedSteps ?? 0} of ${request.totalSteps} approved`;
  }

  return null;
};

/** Everybody's leave, to review, record or upload (M04-04, rebuilt in M04-09). */
const LeavePage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  // M04-12: the leave allowance is pay
  const canSeePay = Util.canActivate([['Payroll', 'read']], administrator);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [view, setView] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );
  const [summary, setSummary] = useState<LeaveRequestSummary | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [managersAway, setManagersAway] = useState<LeaveManagerAwayRow[]>([]);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  // the list opens on the ones waiting for an answer
  const [phase, setPhase] = useState('waiting');
  const [department, setDepartment] = useState('');
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<LeaveRequest | null>(null);
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    // wait until they stop typing
    const timer = setTimeout(() => {
      const next = name.trim().length >= 2 ? name.trim() : '';
      if (next === search) return;
      setSearch(next);
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [name, search]);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a list that has since changed is dropped
    let isCurrent = true;
    setView('loading');
    $api.leave
      .getRequests({
        page,
        // the server names the page size limit
        limit: perPage,
        ...(phase ? { phase } : {}),
        ...(search ? { search } : {}),
        ...(department ? { department } : {}),
        ...(type ? { type } : {}),
      })
      .then((res) => {
        if (!isCurrent) return;
        setRequests(res.data);
        setMeta(res.meta);
        setView('ready');
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setView('off');
          return;
        }
        setRequests([]);
        setView('failed');
        notifyError(error, 'Leave not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, phase, search, department, type, page, perPage, version]);

  // the cards, the department list and managers away help; they fail quietly
  useEffect(() => {
    if (!enabled) return undefined;
    let isCurrent = true;
    const quietly = <T,>(load: () => Promise<T>, use: (_value: T) => void) =>
      Promise.resolve()
        .then(load)
        .then((value) => isCurrent && use(value))
        .catch(() => {});
    quietly(() => $api.leave.getRequestSummary(), setSummary);
    quietly(() => $api.leave.getManagersAway(), setManagersAway);

    return () => {
      isCurrent = false;
    };
  }, [enabled, version]);

  useEffect(() => {
    if (!enabled) return undefined;
    // nothing is set once the page has closed
    let isCurrent = true;
    Promise.resolve()
      .then(() => $api.leave.getDepartments())
      .then((loaded) => isCurrent && setDepartments(loaded))
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
  }, [enabled]);

  const record = () =>
    NiceModal.show(RecordLeaveModal).then(() => {
      toast.success('Leave recorded');
      reload();
    });
  const upload = () =>
    NiceModal.show(LeaveUploadModal, { kind: 'leave' }).then((check) => {
      const saved = check as LeaveUploadCheck;
      toast.success(
        saved.created === 1
          ? '1 leave record saved'
          : `${saved.created ?? saved.ready} leave records saved`,
      );
      reload();
    });
  const setStandIn = (manager: ApprovalPerson, until?: string) =>
    NiceModal.show(StandInModal, { manager, until }).then(reload);

  const filtered = !!(phase || search || department || type);
  const total = meta?.total ?? 0;
  const filterBy = (set: (_value: string) => void) => (value: string) => {
    set(value);
    setPage(1);
  };
  const clearFilters = () => {
    setName('');
    setSearch('');
    setPhase('');
    setDepartment('');
    setType('');
    setPage(1);
  };

  return (
    <DashboardLayout pageTitle="Leave">
      <Head>
        <title>Leave</title>
      </Head>
      {!enabled || view === 'off' ? (
        <FeatureOff />
      ) : (
        <LeaveFrame
          tab="requests"
          action={
            canWrite && (
              <div className="leave-actions">
                <IconButton
                  icon="users"
                  label="Stand-ins"
                  onClick={() => NiceModal.show(StandInsModal, { canWrite })}
                />
                <IconButton icon="upload" label="Upload leave" onClick={upload} />
                <Button primary onClick={record}>
                  <Icon name="plus" size={18} />
                  Record leave
                </Button>
              </div>
            )
          }
        >
          {summary && (
            <dl className="leave-stats" aria-label="Leave at a glance">
              <div>
                <dt>Waiting for an answer</dt>
                <dd>{summary.waiting}</dd>
              </div>
              <div>
                <dt>Away today</dt>
                <dd>{summary.awayToday}</dd>
              </div>
              <div>
                <dt>Going on leave in 14 days</dt>
                <dd>{summary.startingSoon}</dd>
              </div>
            </dl>
          )}
          {managersAway.map((away) => (
            <HrNotice
              key={away.manager.id}
              tone="problem"
              action={
                canWrite && (
                  <Button
                    label="Set a stand-in"
                    onClick={() => setStandIn(away.manager, away.until)}
                  />
                )
              }
            >
              {`${personName(away.manager)} is away until ${longDay(
                away.until,
              )} with no stand-in. ${
                away.waiting === 1
                  ? '1 request is'
                  : `${away.waiting} requests are`
              } waiting for them.`}
            </HrNotice>
          ))}
          <div className="leave-tools">
            <h2 className="leave-tools__count" aria-live="polite">
              {view === 'loading' && !meta
                ? 'Loading'
                : `${total} ${total === 1 ? 'request' : 'requests'}`}
            </h2>
            <SearchBox
              placeholder="Find an employee"
              value={name}
              onChange={setName}
            />
            <Dropdown
              label="Status"
              hideLabel
              value={phase}
              options={[
                { value: '', label: 'All statuses' },
                ...LEAVE_PHASE_OPTIONS,
              ]}
              onChange={filterBy(setPhase)}
            />
            <Dropdown
              label="Department"
              hideLabel
              value={department}
              options={[
                { value: '', label: 'All departments' },
                ...departments.map((one) => ({ value: one, label: one })),
              ]}
              onChange={filterBy(setDepartment)}
            />
            <Dropdown
              label="Leave type"
              hideLabel
              value={type}
              options={[
                { value: '', label: 'All leave types' },
                ...LEAVE_TYPE_OPTIONS,
              ]}
              onChange={filterBy(setType)}
              alignRight
            />
          </div>
          <TableLayout>
            <TableV2 loading={view === 'loading'}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th className="hr-table__wide">Leave</th>
                  <th>Dates</th>
                  <th>Progress</th>
                  <th className="onboarding-table__action">Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const review =
                    canWrite &&
                    !!request.canDecide &&
                    request.status === 'pending';
                  const note = progressNote(request);
                  const count = request.document?.count ?? 0;

                  return (
                    <tr key={request.id}>
                      <td>
                        <div className="leave-person">
                          <LeaveAvatar person={request.employee} />
                          <div>
                            <span>{personName(request.employee)}</span>
                            <span className="onboarding-table__note">
                              {request.employee?.department || ''}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="hr-table__wide">
                        {request.policyName}
                        {count > 0 && (
                          <span className="onboarding-table__note">
                            {count === 1 ? '1 document' : `${count} documents`}
                          </span>
                        )}
                      </td>
                      <td>
                        {rangeWords(request.from, request.to)}
                        <span className="onboarding-table__note">
                          {request.lengthText || daysText(request.days)}
                        </span>
                      </td>
                      <td>
                        <LeaveProgressWords request={request} />
                        {note && (
                          <span className="onboarding-table__note">{note}</span>
                        )}
                      </td>
                      <td className="onboarding-table__action">
                        <IconButton
                          icon="eye"
                          bare
                          label={`${review ? 'Review' : 'View'} ${personName(
                            request.employee,
                          )}`}
                          onClick={() => setOpen(request)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableV2>
          </TableLayout>
          {view === 'failed' && (
            <TableMessage
              alert
              title="We could not load the leave"
              text="Check your internet and try again."
              action={<Button label="Try again" onClick={reload} />}
            />
          )}
          {view === 'ready' && requests.length === 0 && (
            <TableMessage
              title={filtered ? 'Nothing matches' : 'No leave yet'}
              text={
                filtered
                  ? 'No leave matches these filters.'
                  : 'Nobody has asked for leave yet.'
              }
              action={
                filtered && (
                  <Button label="Clear the filters" onClick={clearFilters} />
                )
              }
            />
          )}
          {view !== 'failed' && (
            <Pages
              page={page}
              perPage={perPage}
              total={total}
              noun="requests"
              nounOne="request"
              onPage={setPage}
              onPerPage={(next) => {
                setPerPage(next);
                setPage(1);
              }}
            />
          )}
          <Drawer
            visible={!!open}
            onClose={() => setOpen(null)}
            destroyOnClose
            placement="right"
            width="min(520px, 100%)"
            className="leave-drawer"
            title={
              open && canWrite && open.canDecide && open.status === 'pending'
                ? 'Review leave'
                : 'Leave'
            }
          >
            {open && (
              <LeaveReview
                requestId={open.id}
                canWrite={canWrite}
                canSeePay={canSeePay}
                onChanged={reload}
                onSetStandIn={(manager) =>
                  setStandIn(manager, open.managerAway?.until)
                }
              />
            )}
          </Drawer>
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeavePage, ['Employee', 'read']);
