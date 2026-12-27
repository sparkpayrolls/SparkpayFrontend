import { Drawer } from 'antd';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ClaimBasis, ClaimType, ClaimTypeInput } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { ClaimTypeForm } from '@/components/Claims/claim-type-form.component';
import {
  appliesToLabel,
  dayRuleLabel,
  naira,
  rateLabel,
} from '@/components/Claims/claim.helpers';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ClaimsFrame, HrNotice } from '@/components/HrPage/hr-page.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

/** Overtime, allowances and mileage staff can claim (M03-01). */
const ClaimTypesPage: NextPage = () => {
  const enabled = isFeatureOn('claims');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Employee', 'write']], administrator);
  const [types, setTypes] = useState<ClaimType[]>([]);
  const [monthlyHours, setMonthlyHours] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ClaimType | 'new' | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [loaded, settings] = await Promise.all([
        $api.claims.getTypes(),
        $api.claims.getSettings(),
      ]);
      setTypes(loaded);
      setMonthlyHours(settings.monthlyHours);
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch for this company is off
        setSwitchedOff(true);
        return;
      }
      setFailed(true);
      notifyError(error, 'Claim types not loaded');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const save = async ({
    basis,
    ...input
  }: ClaimTypeInput & { basis: ClaimBasis }) => {
    if (editing === 'new') {
      await $api.claims.addType({ basis, ...input });
    } else if (editing) {
      await $api.claims.updateType(editing.id, input);
    }
    setEditing(null);
    toast.success('Claim type saved');
    await load();
  };

  const setArchived = async (type: ClaimType, archived: boolean) => {
    setBusy(type.id);
    try {
      await $api.claims.setTypeArchived(type.id, archived);
      toast.success(archived ? 'Claim type archived' : 'Claim type brought back');
      await load();
    } catch (error) {
      notifyError(error, 'Claim type not changed');
    } finally {
      setBusy('');
    }
  };

  const archivedCount = types.filter(
    ({ status }) => status === 'archived',
  ).length;
  const shown = types.filter(
    ({ status }) => showArchived || status === 'active',
  );
  const isLoaded = !loading && !failed;

  return (
    <DashboardLayout pageTitle="Claims">
      <Head>
        <title>Overtime and allowances</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <ClaimsFrame
          tab="types"
          action={
            canEdit && (
              <Button
                label="Add claim type"
                primary
                disabled={!isLoaded}
                onClick={() => setEditing('new')}
              />
            )
          }
        >
          {isLoaded && monthlyHours === null && (
            <HrNotice
              action={
                <Link href="/claims/settings">
                  <a className="onboarding-link">Set the monthly hours</a>
                </Link>
              }
            >
              To pay overtime by the hour, tell us how many hours a month your
              employees work.
            </HrNotice>
          )}
          {archivedCount > 0 && (
            <label className="hr-check">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={() => setShowArchived(!showArchived)}
              />
              Show archived claim types ({archivedCount})
            </label>
          )}
          <Drawer
            visible={!!editing}
            onClose={() => setEditing(null)}
            destroyOnClose
            placement="right"
            title={
              editing === 'new'
                ? 'Add a claim type'
                : editing && `Change ${editing.name}`
            }
          >
            {editing && (
              <ClaimTypeForm
                type={editing === 'new' ? undefined : editing}
                hasMonthlyHours={monthlyHours !== null}
                onSave={save}
              />
            )}
          </Drawer>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Claim type</th>
                  <th>What it pays</th>
                  <th className="hr-table__wide">Monthly limit</th>
                  <th className="hr-table__wide">Who can claim it</th>
                  {canEdit && (
                    <th className="onboarding-table__action">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.map((type) => {
                  const archived = type.status === 'archived';

                  return (
                    <tr key={type.id}>
                      <td>
                        {type.name}
                        {archived && ' (archived)'}
                        <span className="onboarding-table__note">
                          {dayRuleLabel(type.days)}
                        </span>
                      </td>
                      <td>
                        {rateLabel(type)}
                        <span className="onboarding-table__note">
                          {type.taxable ? 'Taxable' : 'Not taxable'}
                        </span>
                      </td>
                      <td className="hr-table__wide">
                        {type.monthlyCapKobo === null
                          ? 'None'
                          : naira(type.monthlyCapKobo)}
                      </td>
                      <td className="hr-table__wide">
                        {appliesToLabel(type.appliesTo)}
                      </td>
                      {canEdit && (
                        <td>
                          <div className="hr-row-actions">
                            {!archived && (
                              <button
                                type="button"
                                className="onboarding-link"
                                aria-label={`Change ${type.name}`}
                                onClick={() => setEditing(type)}
                              >
                                Change
                              </button>
                            )}
                            <button
                              type="button"
                              className="onboarding-link"
                              aria-label={`${
                                archived ? 'Bring back' : 'Archive'
                              } ${type.name}`}
                              disabled={!!busy}
                              onClick={() => setArchived(type, !archived)}
                            >
                              {archived ? 'Bring back' : 'Archive'}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the claim types." />
              <Button label="Try again" onClick={load} />
            </div>
          )}
          {isLoaded && shown.length === 0 && (
            <TableEmptyState
              text={
                archivedCount
                  ? 'All your claim types are archived'
                  : 'No claim types yet. Add the overtime and allowances your employees can claim.'
              }
            />
          )}
        </ClaimsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ClaimTypesPage, ['Employee', 'read']);
