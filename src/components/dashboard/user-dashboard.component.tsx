import { useEffect } from 'react';
import { EmployeeCardSvg, OrganisationCardSvg, PayrollCardSvg } from '../svg';
import { UserDashboardTable } from '../Table/user-dashboard-table.component';
import { IUserDashboard } from '../types';
import { DashboardCard } from '../Card/dashboard-card.component';
import { Util } from 'src/helpers/util';

export const UserDashboard = (props: IUserDashboard) => {
  const { getData, loading, data } = props;

  useEffect(() => {
    getData();
  }, [getData]);

  return (
    <>
      <section className="dashboard__stats-section">
        <DashboardCard
          Icon={OrganisationCardSvg}
          icon="building"
          value={Util.formatNumber(data.totalNumberOfCompanies)}
          title="Organisations"
          loading={loading}
        />

        <DashboardCard
          Icon={PayrollCardSvg}
          icon="receipt-2"
          value={Util.formatNumber(data.totalNumberOfPayrolls)}
          loading={loading}
          title="Payrolls"
        />

        <DashboardCard
          Icon={EmployeeCardSvg}
          icon="users"
          value={Util.formatNumber(data.totalNumberOfEmployees)}
          loading={loading}
          title="Employees"
        />
      </section>

      <section className="dashboard__transactions-section">
        <div className="transactions__header">
          <h3 className="transactions__title">Recent Payrolls</h3>
        </div>

        <UserDashboardTable loading={!!loading} data={data.recentPayrolls} />
      </section>
    </>
  );
};
