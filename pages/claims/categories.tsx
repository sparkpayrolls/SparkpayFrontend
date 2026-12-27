import { Drawer } from 'antd';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ExpenseCategory, ExpenseCategoryInput } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { naira } from '@/components/Claims/claim.helpers';
import { ExpenseCategoryForm } from '@/components/Claims/expense-category-form.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ClaimsFrame } from '@/components/HrPage/hr-page.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const limit = (kobo: number | null) => (kobo === null ? 'None' : naira(kobo));

/** What staff can claim back, and up to how much (M03-02). */
const ExpenseCategoriesPage: NextPage = () => {
  const enabled = isFeatureOn('claims');
  const administrator = useAppSelector((state) => state.administrator);
  const canEdit = Util.canActivate([['Employee', 'write']], administrator);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ExpenseCategory | 'new' | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setCategories(await $api.claims.getCategories());
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch for this company is off
        setSwitchedOff(true);
        return;
      }
      setFailed(true);
      notifyError(error, 'Expense categories not loaded');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const save = async (input: ExpenseCategoryInput) => {
    if (editing === 'new') {
      await $api.claims.addCategory(input);
    } else if (editing) {
      await $api.claims.updateCategory(editing.id, input);
    }
    setEditing(null);
    toast.success('Category saved');
    await load();
  };

  const setArchived = async (category: ExpenseCategory, archived: boolean) => {
    setBusy(category.id);
    try {
      await $api.claims.setCategoryArchived(category.id, archived);
      toast.success(archived ? 'Category archived' : 'Category brought back');
      await load();
    } catch (error) {
      notifyError(error, 'Category not changed');
    } finally {
      setBusy('');
    }
  };

  const archivedCount = categories.filter(
    ({ status }) => status === 'archived',
  ).length;
  const shown = categories.filter(
    ({ status }) => showArchived || status === 'active',
  );
  const isLoaded = !loading && !failed;

  return (
    <DashboardLayout pageTitle="Claims">
      <Head>
        <title>Expense categories</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <ClaimsFrame
          tab="categories"
          action={
            canEdit && (
              <Button
                label="Add category"
                primary
                disabled={!isLoaded}
                onClick={() => setEditing('new')}
              />
            )
          }
        >
          {archivedCount > 0 && (
            <label className="hr-check">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={() => setShowArchived(!showArchived)}
              />
              Show archived categories ({archivedCount})
            </label>
          )}
          <Drawer
            visible={!!editing}
            onClose={() => setEditing(null)}
            destroyOnClose
            placement="right"
            title={
              editing === 'new'
                ? 'Add an expense category'
                : editing && `Change ${editing.name}`
            }
          >
            {editing && (
              <ExpenseCategoryForm
                category={editing === 'new' ? undefined : editing}
                onSave={save}
              />
            )}
          </Drawer>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Needs a receipt</th>
                  <th className="hr-table__wide">Limit for one claim</th>
                  <th className="hr-table__wide">Monthly limit</th>
                  {canEdit && (
                    <th className="onboarding-table__action">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {shown.map((category) => {
                  const archived = category.status === 'archived';

                  return (
                    <tr key={category.id}>
                      <td>
                        {category.name}
                        {archived && ' (archived)'}
                      </td>
                      <td>
                        {category.receiptAboveKobo
                          ? `Above ${naira(category.receiptAboveKobo)}`
                          : 'Always'}
                      </td>
                      <td className="hr-table__wide">
                        {limit(category.claimLimitKobo)}
                      </td>
                      <td className="hr-table__wide">
                        {limit(category.monthlyLimitKobo)}
                      </td>
                      {canEdit && (
                        <td>
                          <div className="hr-row-actions">
                            {!archived && (
                              <button
                                type="button"
                                className="onboarding-link"
                                aria-label={`Change ${category.name}`}
                                onClick={() => setEditing(category)}
                              >
                                Change
                              </button>
                            )}
                            <button
                              type="button"
                              className="onboarding-link"
                              aria-label={`${
                                archived ? 'Bring back' : 'Archive'
                              } ${category.name}`}
                              disabled={!!busy}
                              onClick={() => setArchived(category, !archived)}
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
              <TableEmptyState text="We could not load the expense categories." />
              <Button label="Try again" onClick={load} />
            </div>
          )}
          {isLoaded && shown.length === 0 && (
            <TableEmptyState
              text={
                archivedCount
                  ? 'All your expense categories are archived'
                  : 'No expense categories yet. Add what your employees can claim back, such as fuel.'
              }
            />
          )}
        </ClaimsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ExpenseCategoriesPage, ['Employee', 'read']);
