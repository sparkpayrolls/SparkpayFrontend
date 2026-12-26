import NiceModal from '@ebay/nice-modal-react';
import { useCallback, useState } from 'react';
import { Button } from '../../src/components/Button/Button.component';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { Employee } from 'src/api/types';
import { $api } from 'src/api';
import { notifyLoadError } from 'src/helpers/errors/notify-error';
import { CreateEmployeeGroupModal } from '@/components/Modals/CreateEmployeeGroupModal.component';
import { useAppSelector } from 'src/redux/hooks';
import { EmployeeTab } from '@/components/Employee/employee-tab.component';
import { Util } from 'src/helpers/util';
import { EmployeeGroup } from '@/components/Employee/employee-group-tab.component';
import { NextPage } from 'next';
import { PlusSvg } from '@/components/svg';
import { Tab } from '@/components/Tab/tab.component';
import { TabPane } from '@/components/Tab/tabpane.component';
import {
  MoreMenuHorizontalSVG,
  EditSquareSVG,
  Plus2Svg,
} from '@/components/svg';
import { Dropdown, Menu } from 'antd';
import Link from 'next/link';
import { useSelectedTab } from 'src/helpers/hooks/use-selected-tab';
import { isFeatureOn } from 'src/helpers/features';

const EmployeePage: NextPage = () => {
  const administrator = useAppSelector((state) => state.administrator);
  const [loading, setLoading] = useState(true);
  const [groupTabControl, setGroupTabControl] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [paginationMeta, setPaginationMeta] = useState(
    Util.getDefaultPaginationMeta({}),
  );
  const { onTabChange, selectedTab } = useSelectedTab('employees');

  const getEmployees = useCallback(
    async (
      page?: number,
      perPage?: number,
      search?: string,
      all?: boolean,
      filter?: Record<string, unknown>,
    ) => {
      try {
        setLoading(true);
        const res = await $api.employee.getEmployees({
          page,
          perPage,
          search,
          all,
          salaryRange: filter?.salaryRange,
          status: filter?.status,
        });
        setEmployees(res.data);
        if (res.meta) {
          setPaginationMeta(res.meta);
        }
      } catch (error) {
        notifyLoadError(error, 'Employees not loaded');
      } finally {
        setLoading(false);
      }
    },
    [setEmployees],
  );

  const onCreateGroup = () => {
    NiceModal.show(CreateEmployeeGroupModal).then(() => {
      setGroupTabControl(!groupTabControl);
    });
  };

  const menu = (
    <Menu>
      <Menu.Item key="0">
        <Link href="/employees/employee-list">
          <a className="employee-menu-list">
            <Plus2Svg /> Add employee
          </a>
        </Link>
      </Menu.Item>

      <Menu.Item key="1">
        <button className="employee-menu-list" onClick={onCreateGroup}>
          <EditSquareSVG /> Create employee group
        </button>
      </Menu.Item>
    </Menu>
  );

  return (
    <DashboardLayout pageTitle="Employees">
      <div className="employee-section">
        <div className=" employee-section__details">
          <div className="employee-section__head">
            <h1 className="employee-section__title">Employee Settings</h1>
            <div className="employee-section__employee-button">
              {selectedTab === 'groups' && (
                <Button
                  label="Create Employee Group"
                  onClick={onCreateGroup}
                  className="employee-section__submit-btn"
                  primary
                  type="submit"
                />
              )}
              {selectedTab === 'employees' && (
                <>
                  {isFeatureOn('documents') && (
                    <Button
                      element="a"
                      href="/employees/documents"
                      label="Documents"
                      className="employee-section__employee-button1"
                    />
                  )}
                  {isFeatureOn('onboarding') && (
                    <Button
                      element="a"
                      href="/employees/onboarding"
                      label="Onboarding"
                      className="employee-section__employee-button1"
                    />
                  )}
                  {isFeatureOn('exits') && (
                    <Button
                      element="a"
                      href="/employees/exits"
                      label="Leaving"
                      className="employee-section__employee-button1"
                    />
                  )}
                  {isFeatureOn('employmentProfiles') && (
                    <Button
                      element="a"
                      href="/employees/profiles"
                      label="Employment Details"
                      className="employee-section__employee-button1"
                    />
                  )}
                  <Button
                    element="a"
                    href="/employees/bulk-update"
                    label="Update Employees"
                    className="employee-section__employee-button1"
                    type="submit"
                  />
                  <Button
                    element="a"
                    href="/employees/employee-list"
                    label={
                      <>
                        <PlusSvg />
                        &nbsp;{'Add\xa0Employee'}
                      </>
                    }
                    className="employee-section__submit-btn"
                    primary
                    type="submit"
                  />
                </>
              )}
            </div>

            <Dropdown
              overlay={menu}
              trigger={['click']}
              overlayClassName="employee-dropdown"
            >
              <button className="employee-section__employee-menu">
                <MoreMenuHorizontalSVG />
              </button>
            </Dropdown>
          </div>

          <Tab
            onChange={onTabChange}
            active={selectedTab}
            default={'employees'}
          >
            <TabPane tab="Employees" key="employees">
              <EmployeeTab
                administrator={administrator}
                loading={loading}
                employees={employees}
                paginationMeta={paginationMeta}
                refreshEmployees={getEmployees}
              />
            </TabPane>
            <TabPane key="groups" tab="Groups">
              <EmployeeGroup refreshList={groupTabControl} />
            </TabPane>
          </Tab>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default withAuth(EmployeePage, ['Employee', 'read']);
