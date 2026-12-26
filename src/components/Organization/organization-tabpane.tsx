import { useCallback, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { notifyError, notifyLoadError } from 'src/helpers/errors/notify-error';
import { Administrator, Company } from 'src/api/types';
import { Util } from 'src/helpers/util';
import { useAppDispatch } from 'src/redux/hooks';
import { refreshCompanies } from 'src/redux/slices/companies/companies.slice';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { OrganizationTable } from '../Table/organization-table';

interface IOrganizationTabPane {
  trigger?: string;
}

export const OrganizationTabPane = (props: IOrganizationTabPane) => {
  const { trigger } = props;
  const [loading, setLoading] = useState(false);

  const [{ data, meta }, setData] = useState({
    data: [] as Administrator[],
    meta: Util.getDefaultPaginationMeta({}),
  });
  const [query, setQuery] = useState({} as Record<string, any>);
  const dispatch = useAppDispatch();

  const getOrganizations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await $api.company.getCompaniesPaginated(query);

      setData((i) => res as typeof i);
    } catch (error) {
      notifyLoadError(error, 'Organisations not loaded');
    } finally {
      setLoading(false);
    }
  }, [setLoading, setData, query]);

  const deleteOrganization = async (id: string) => {
    if (!loading) {
      const shouldDelete = await confirmation({
        text: 'Are you sure you want to permanently delete this organisation?',

      });
      if (shouldDelete) {
        const toast = (await import('react-toastify')).toast;
        setLoading(true);
        const clone = data.map((d) => ({ ...d }));
        try {
          setData({
            meta,
            data: data.filter((d) => (d.company as Company).id !== id),
          });
          await $api.company.deleteCompany(id);
          getOrganizations();
          refreshCompanies(dispatch);
          toast.success('company deleted successfully');
        } catch (error) {
          notifyError(error, 'Organisation not deleted');
          setData({ meta, data: clone });
        } finally {
          setLoading(false);
        }
      }
    }
  };

  useEffect(() => {
    getOrganizations();
  }, [getOrganizations, trigger]);

  return (
    <div className="organisation__table-section">
      <OrganizationTable
        organizations={data}
        paginationMeta={meta}
        getOrganizations={setQuery}
        deleteOrganisation={deleteOrganization}
        loading={loading}
      />
    </div>
  );
};
