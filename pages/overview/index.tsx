import { NextPage } from 'next';
import DashboardLayout from 'src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { CreateOrganisationButton } from '@/components/Button/create-organisation-button.component';
import { useAppDispatch, useAppSelector } from 'src/redux/hooks';
import { UserDashboard } from '@/components/dashboard/user-dashboard.component';
import { OrganisationDashboard } from '@/components/dashboard/organisation-dashboard.component';
import NiceModal from '@ebay/nice-modal-react';
import { useCallback, useEffect, useState } from 'react';
import { OrganisationDashboardData, UserDashboardData } from 'src/api/types';
import { $api } from 'src/api';
import { notifyLoadError } from 'src/helpers/errors/notify-error';
import { CreateOrgnizationModal } from '@/components/Modals/CreateOrganizationModal.component';
import { refreshCompanies } from 'src/redux/slices/companies/companies.slice';
import { getCurrentAdministrator } from 'src/redux/slices/administrator/administrator.slice';
import { useRouter } from 'next/router';

const Dashboard: NextPage = () => {
  const router = useRouter();
  const { administrator, companies } = useAppSelector((state) => state);
  const dispatch = useAppDispatch();
  const [loading, setLoading] = useState(false);
  const [userDashboardData, setUserDashboardData] = useState<UserDashboardData>(
    {
      totalNumberOfCompanies: 0,
      recentPayrolls: [],
      totalNumberOfEmployees: 0,
      totalNumberOfPayrolls: 0,
    },
  );
  const [organisationDashboardData, setOrganisationDashboardData] =
    useState<OrganisationDashboardData>({
      recentTransactions: [],
      totalNumberOfEmployees: 0,
      totalNumberOfPayrolls: 0,
      totalPayrollBurden: 0,
    });

  const getUserDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await $api.dashboard.getUserDashboardData();

      setUserDashboardData(data);
    } catch (error) {
      notifyLoadError(error, 'Overview not loaded');
    } finally {
      setLoading(false);
    }
  }, [setUserDashboardData]);

  const getOrganisationDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await $api.dashboard.getCompanyDashboardData();

      setOrganisationDashboardData(data);
    } catch (error) {
      notifyLoadError(error, 'Overview not loaded');
    } finally {
      setLoading(false);
    }
  }, [setOrganisationDashboardData]);

  useEffect(() => {
    if (!companies.length) {
      NiceModal.show(CreateOrgnizationModal).then(() => {
        refreshCompanies(dispatch);
        getCurrentAdministrator(dispatch);
        router.replace('/employees');
      });
    }

    return () => {
      NiceModal.hide(CreateOrgnizationModal);
    };
  }, [companies, dispatch, getUserDashboardData, router]);

  return (
    <DashboardLayout loading={loading} pageTitle="Overview">
      <div className="dashboard">
        <div className="dashboard__top-bar">
          <h2 className="dashboard__title">Overview</h2>

          {!administrator && (
            <CreateOrganisationButton onCreate={getUserDashboardData} />
          )}
        </div>

        {!administrator ? (
          <UserDashboard
            getData={getUserDashboardData}
            loading={loading}
            data={userDashboardData}
          />
        ) : (
          <OrganisationDashboard
            getData={getOrganisationDashboardData}
            loading={loading}
            data={organisationDashboardData}
            administrator={administrator}
          />
        )}
      </div>
    </DashboardLayout>
  );
};

export default withAuth(Dashboard, ['Overview', 'read']);
