import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import {
  LeavePolicy,
  LeavePolicyRules,
  LeavePolicySuggestion,
  LeavePolicyStatusFilter,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import {
  Dropdown,
  IconButton,
  Pages,
  RowMenu,
  SearchBox,
  TableMessage,
} from '@/components/Controls';
import { Icon } from '@/components/Icon/icon.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LeavePolicyForm } from '@/components/Leave/leave-policy-form.component';
import {
  appliesToLabel,
  daysLabel,
  leaveTypeLabel,
  newSuggestions,
} from '@/components/Leave/leave-policy.helpers';
import { LeaveFrame } from '@/components/HrPage/hr-page.component';
import { Glyph } from '@/components/Onboarding/onboarding-frame.component';
import { LeavePolicyAbout } from '@/components/Leave/leave-policy-about.component';
import { LeaveRulesModal } from '@/components/Leave/leave-rules-modal.component';
import { LeaveAllowanceModal } from '@/components/Leave/leave-allowance-modal.component';
import { LeaveApproversModal } from '@/components/Leave/leave-approvers-modal.component';
import { MissingGenderModal } from '@/components/Leave/missing-gender-modal.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

type Editing = { policy?: LeavePolicy } | null;

const STATUS_OPTIONS: { value: LeavePolicyStatusFilter; label: string }[] = [
  { value: 'active', label: 'In use' },
  { value: 'archived', label: 'Archived' },
  { value: 'all', label: 'All' },
];

/** The employer's leave policies (M04-01). */
const LeavePoliciesPage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const canChange = Util.canActivate([['Employee', 'write']], administrator);
  // M04-12: leave allowance is pay, so it is for people who can see payroll
  const seesPay = Util.canActivate([['Payroll', 'read']], administrator);
  const changesPay = Util.canActivate([['Payroll', 'write']], administrator);
  const [allowanceOn, setAllowanceOn] = useState(false);
  const [status, setStatus] = useState<LeavePolicyStatusFilter>('active');
  const [policies, setPolicies] = useState<LeavePolicy[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const router = useRouter();
  // the open form lives in the address, so the browser's back closes it
  const open = router.query.policy as string | undefined;
  const openedHere = useRef(false);
  const openPolicy =
    open && open !== 'new'
      ? policies.find(({ id }) => id === open)
      : undefined;
  // a policy that is not in the list yet shows the list until it is
  const editing: Editing =
    open === 'new' ? {} : openPolicy ? { policy: openPolicy } : null;
  const setEditing = (next: Editing) => {
    const query = Object.fromEntries(
      Object.entries(router.query).filter(([key]) => key !== 'policy'),
    );
    if (!next) {
      if (openedHere.current) {
        openedHere.current = false;
        router.back();
      } else {
        router.replace({ pathname: router.pathname, query }, undefined, {
          shallow: true,
        });
      }
      return;
    }
    openedHere.current = true;
    router.push(
      {
        pathname: router.pathname,
        query: { ...query, policy: next.policy?.id || 'new' },
      },
      undefined,
      { shallow: true },
    );
  };
  const [suggestions, setSuggestions] = useState<LeavePolicySuggestion[] | null>(
    null,
  );
  const [chosen, setChosen] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [find, setFind] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  // the server sends every policy; finding and pages happen here
  const found = useMemo(() => {
    const words = find.trim().toLowerCase();

    return words
      ? policies.filter((one) => one.name.toLowerCase().includes(words))
      : policies;
  }, [policies, find]);
  const shown = found.slice((page - 1) * perPage, page * perPage);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setPolicies(await $api.leave.getPolicies(status));
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch for this company is off
        setSwitchedOff(true);
        return;
      }
      setPolicies([]);
      setFailed(true);
      notifyError(error, 'Leave policies not loaded');
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  // a 404 means the switch is off: the button stays away, quietly
  useEffect(() => {
    if (!enabled || !seesPay) return undefined;
    let isCurrent = true;
    Promise.resolve()
      .then(() => $api.leave.getAllowanceSettings())
      .then(() => isCurrent && setAllowanceOn(true))
      .catch(
        (error) =>
          isCurrent && setAllowanceOn(HttpError.parse(error).status !== 404),
      );

    return () => {
      isCurrent = false;
    };
  }, [enabled, seesPay]);

  const save = async (rules: LeavePolicyRules) => {
    if (editing?.policy) {
      await $api.leave.updatePolicy(editing.policy.id, rules);
      toast.success('Policy saved');
    } else {
      await $api.leave.createPolicy(rules);
      toast.success('Policy added');
    }
    setEditing(null);
    await load();
  };

  const showSuggestions = async () => {
    try {
      const all = newSuggestions(await $api.leave.getSuggested(), policies);
      setSuggestions(all);
      setChosen(all.map((one) => one.name));
    } catch (error) {
      notifyError(error, 'Suggestions not loaded');
    }
  };

  const addChosen = async () => {
    if (!suggestions) return;
    setAdding(true);
    const picked = suggestions.filter((one) => chosen.includes(one.name));
    // one at a time, so a refusal names the policy and the rest still go in
    const added = await picked.reduce(async (previous, suggestion) => {
      const count = await previous;
      try {
        await $api.leave.createPolicy(suggestion);
        return count + 1;
      } catch (error) {
        notifyError(error, `${suggestion.name} not added`);
        return count;
      }
    }, Promise.resolve(0));
    setAdding(false);
    if (added) {
      toast.success(added === 1 ? '1 policy added' : `${added} policies added`);
    }
    setSuggestions(null);
    await load();
  };

  const act = async (
    policy: LeavePolicy,
    action: 'archive' | 'restore' | 'delete',
  ) => {
    setBusy(policy.id);
    try {
      if (action === 'archive') {
        await $api.leave.archivePolicy(policy.id);
        toast.success('Policy archived');
      } else if (action === 'restore') {
        await $api.leave.restorePolicy(policy.id);
        toast.success('Policy restored');
      } else {
        await $api.leave.deletePolicy(policy.id);
        toast.success('Policy deleted');
      }
      setConfirmDelete(null);
      await load();
    } catch (error) {
      const title = {
        archive: 'Policy not archived',
        restore: 'Policy not restored',
        delete: 'Policy not deleted',
      }[action];
      notifyError(error, title);
    } finally {
      setBusy(null);
    }
  };

  const off = !enabled || switchedOff;

  return (
    <DashboardLayout pageTitle="Leave policies">
      <Head>
        <title>Leave policies</title>
      </Head>
      {off && <FeatureOff />}
      {!off && editing && (
        <div className="leave onboarding">
          <button
            type="button"
            className="onboarding__back"
            onClick={() => setEditing(null)}
          >
            <Glyph name="back" />
            Back to policies
          </button>
          <LeavePolicyForm
            policy={editing.policy}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}
      {!off && !editing && (
        <LeaveFrame
          tab="policies"
          action={
            <div className="leave-actions">
              {seesPay && allowanceOn && (
                <IconButton
                  icon="cash"
                  label="Leave allowance"
                  onClick={() =>
                    NiceModal.show(LeaveAllowanceModal, {
                      canChange: changesPay,
                    })
                  }
                />
              )}
              <IconButton
                icon="user-cog"
                label="Who approves leave"
                onClick={() =>
                  NiceModal.show(LeaveApproversModal, { canChange })
                }
              />
              <IconButton
                icon="file-text"
                label={canChange ? 'Upload leave rules' : 'Leave rules'}
                onClick={() => NiceModal.show(LeaveRulesModal, { canChange })}
              />
              {canChange && (
                <Button primary onClick={() => setEditing({})}>
                  <Icon name="plus" size={18} />
                  Add a policy
                </Button>
              )}
            </div>
          }
        >
          <div className="leave">
            <div className="leave-tools">
              <h2 className="leave-tools__count" aria-live="polite">
                {loading && !policies.length
                  ? 'Loading'
                  : `${found.length} ${
                      found.length === 1 ? 'policy' : 'policies'
                    }`}
              </h2>
              <SearchBox
                placeholder="Find a policy"
                value={find}
                onChange={(value) => {
                  setFind(value);
                  setPage(1);
                }}
              />
              <Dropdown
                label="Show"
                hideLabel
                value={status}
                options={STATUS_OPTIONS}
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                alignRight
              />
            </div>
            {suggestions && (
              <section className="leave__card" aria-label="Suggested policies">
                <h2 className="leave__title">Suggested policies</h2>
                <p>
                  These follow the Labour Act minimums or give more. Untick any
                  you do not want. You can change each one after adding it.
                </p>
                {suggestions.length === 0 && (
                  <p>You already have every suggested policy.</p>
                )}
                {suggestions.map((suggestion) => (
                  <div key={suggestion.name}>
                  <label className="leave__choice">
                    <input
                      type="checkbox"
                      checked={chosen.includes(suggestion.name)}
                      onChange={() =>
                        setChosen((now) =>
                          now.includes(suggestion.name)
                            ? now.filter((name) => name !== suggestion.name)
                            : [...now, suggestion.name],
                        )
                      }
                    />
                    {suggestion.name}: {daysLabel(suggestion.daysPerYear)} a
                    year, {suggestion.paid ? 'paid' : 'unpaid'}
                  </label>
                  <LeavePolicyAbout
                    name={suggestion.name}
                    description={suggestion.description}
                  />
                  </div>
                ))}
                <div className="leave__actions">
                  <Button
                    label="Add selected"
                    primary
                    showSpinner={adding}
                    disabled={adding || chosen.length === 0}
                    onClick={addChosen}
                  />
                  <Button
                    label="Cancel"
                    disabled={adding}
                    onClick={() => setSuggestions(null)}
                  />
                </div>
              </section>
            )}
            <TableLayout>
              <TableV2 loading={loading} className="leave-policies">
                <thead>
                  <tr>
                    <th>Policy</th>
                    <th>Days a year</th>
                    <th>Who can take it</th>
                    <th className="hr-table__wide">Carry over</th>
                    <th>We ask for</th>
                    {status !== 'active' && <th>Status</th>}
                    {canChange && <th className="leave-table__more">More</th>}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((policy) => (
                    <tr key={policy.id}>
                      <td>
                        {canChange && policy.status === 'active' ? (
                          <button
                            type="button"
                            className="onboarding-link"
                            onClick={() => setEditing({ policy })}
                          >
                            {policy.name}
                          </button>
                        ) : (
                          policy.name
                        )}
                        {!canChange && (
                          <LeavePolicyAbout
                            name={policy.name}
                            description={policy.description}
                          />
                        )}
                      </td>
                      <td>
                        {policy.listWords?.days ??
                          `${daysLabel(policy.daysPerYear)}, ${
                            policy.paid ? 'paid' : 'unpaid'
                          }`}
                      </td>
                      <td>
                        {policy.listWords?.who ?? appliesToLabel(policy)}
                        {!!policy.peopleWithoutGender && (
                          <button
                            type="button"
                            className="onboarding-link leave-table__notice"
                            onClick={() =>
                              NiceModal.show(MissingGenderModal, {
                                policyId: policy.id,
                                policyName: policy.name,
                                canChange,
                              }).then(load)
                            }
                          >
                            {policy.peopleWithoutGender === 1
                              ? '1 person has no gender set'
                              : `${policy.peopleWithoutGender} people have no gender set`}
                          </button>
                        )}
                      </td>
                      <td className="hr-table__wide">
                        {policy.listWords?.carryOver ??
                          (policy.carryOver.maxDays
                            ? daysLabel(policy.carryOver.maxDays)
                            : 'No')}
                      </td>
                      <td>
                        {policy.listWords?.asksFor ??
                          leaveTypeLabel(policy.type)}
                      </td>
                      {status !== 'active' && (
                        <td>
                          {policy.status === 'active' ? 'In use' : 'Archived'}
                        </td>
                      )}
                      {canChange && (
                        <td className="leave-table__more">
                          {confirmDelete === policy.id ? (
                            <div className="leave__row-actions">
                              <Button
                                label="Yes, delete"
                                disabled={busy === policy.id}
                                onClick={() => act(policy, 'delete')}
                              />
                              <Button
                                label="Keep it"
                                onClick={() => setConfirmDelete(null)}
                              />
                            </div>
                          ) : (
                            <RowMenu
                              label={`More for ${policy.name}`}
                              items={[
                                ...(policy.status === 'active'
                                  ? [
                                      {
                                        key: 'edit',
                                        label: 'Edit',
                                        icon: 'pencil' as const,
                                        onSelect: () => setEditing({ policy }),
                                      },
                                      {
                                        key: 'archive',
                                        label: 'Archive',
                                        icon: 'archive' as const,
                                        disabled: busy === policy.id,
                                        onSelect: () => act(policy, 'archive'),
                                      },
                                    ]
                                  : [
                                      {
                                        key: 'restore',
                                        label: 'Restore',
                                        icon: 'calendar-repeat' as const,
                                        disabled: busy === policy.id,
                                        onSelect: () => act(policy, 'restore'),
                                      },
                                    ]),
                                // only while nothing has used it, as today
                                ...(!policy.inUse
                                  ? [
                                      {
                                        key: 'delete',
                                        label: 'Delete',
                                        icon: 'trash' as const,
                                        danger: true,
                                        onSelect: () =>
                                          setConfirmDelete(policy.id),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </TableV2>
            </TableLayout>
            {!loading && failed && (
              <TableMessage
                alert
                title="We could not load the leave policies"
                text="Check your internet and try again."
                action={<Button label="Try again" onClick={load} />}
              />
            )}
            {!loading && !failed && policies.length === 0 && (
              <TableMessage
                title={
                  status === 'active' ? 'No leave policies yet' : 'No policies'
                }
                text={
                  status === 'active'
                    ? 'Add one, or start with the suggested policies.'
                    : 'No leave policies to show.'
                }
                action={
                  canChange &&
                  status === 'active' &&
                  !suggestions && (
                    <Button
                      label="Start with suggested policies"
                      onClick={showSuggestions}
                    />
                  )
                }
              />
            )}
            {!loading && !failed && !!policies.length && !found.length && (
              <TableMessage
                title="Nothing matches"
                text={`No policy is called "${find.trim()}".`}
                action={
                  <Button label="Clear the search" onClick={() => setFind('')} />
                }
              />
            )}
            {!failed && (
              <Pages
                page={page}
                perPage={perPage}
                total={found.length}
                noun="policies"
                nounOne="policy"
                onPage={setPage}
                onPerPage={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
            )}
            {canChange &&
              status === 'active' &&
              !!policies.length &&
              !suggestions && (
                <button
                  type="button"
                  className="onboarding-link leave__more-link"
                  onClick={showSuggestions}
                >
                  Add suggested policies
                </button>
              )}
          </div>
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeavePoliciesPage, ['Employee', 'read']);
