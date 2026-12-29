import { Util } from 'src/helpers/util';
import { InfoPopUp } from './salary-breakdown';
import Skeleton from 'react-loading-skeleton';
import { TableLayout } from '../Table/table-layout.component';
import { TableV2 } from '../Table/Table.component';
import { TableEmptyState } from '../EmptyState/table-emptystate.component';
import { Pagination } from '../Pagination/pagination.component';
import { InputV2 } from '../Input/Input.component';
import { SelectInput } from '../Input/seletct-input';
import { StatusChip } from '../StatusChip/status-chip.component';
import { Switch } from '@/components/Controls';
import { useRemittanceEmployeesTabContext } from './organization-hooks';
import { useStates } from 'src/helpers/hooks/use-org-details';

export const EmployeesTaxViewTab = () => {
  const { states } = useStates();
  const {
    updateStatus,
    updateEmployee,
    handleSearch,
    isEmpty,
    currency,
    employeeLoading,
    loading,
    data,
    setParams,
    yearlyRentAmounts,
    setYearlyRentAmounts,
  } = useRemittanceEmployeesTabContext();

  return (
    <div className="view-employees__tax">
      <div className="view-employees__tax__top">
        <div className="view-employees__tax__top-cont">
          <div className="view-employees__tax__top-cont__info">
            <p className="view-employees__tax__top-cont__info-sm">
              Total Remittance Amount
            </p>
            <InfoPopUp>Total amount of Tax Remittance</InfoPopUp>
          </div>
          <p className="view-employees__tax__top-cont__info-md">
            {!Number.isFinite(data?.data?.totalPayrollTax) ? (
              <Skeleton width={150} />
            ) : (
              Util.formatMoneyString(currency)(data?.data?.totalPayrollTax)
            )}
          </p>
        </div>
        <div className="view-employees__tax__top-cont">
          <div className="view-employees__tax__top-cont__info">
            <div className="view-employees__tax__top-cont__info-sm">
              <p>Active Tax Employees</p>
            </div>
            <InfoPopUp>Employees who are on Tax remittance</InfoPopUp>
          </div>
          <p className="view-employees__tax__top-cont__info-md">
            {!Number.isFinite(data?.data?.taxEmployees) ? (
              <Skeleton width={150} />
            ) : (
              <>{Util.formatNumber(data?.data?.taxEmployees)} Employees</>
            )}
          </p>
        </div>
        <div className="view-employees__tax__top-cont">
          <div className="view-employees__tax__top-cont__info">
            <p className="view-employees__tax__top-cont__info-sm">
              Non Active Tax Employees
            </p>
            <InfoPopUp>Employees who are not on Tax remittance</InfoPopUp>
          </div>
          <p className="view-employees__tax__top-cont__info-md">
            {!Number.isFinite(data?.data?.taxEmployees) ? (
              <Skeleton width={150} />
            ) : (
              <>
                {Util.formatNumber(
                  (data?.meta?.total || 0) - (data?.data?.taxEmployees || 0),
                )}{' '}
                Employees
              </>
            )}
          </p>
        </div>
      </div>

      <TableLayout
        title={
          !Number.isFinite(data?.meta?.total) ? (
            <Skeleton width={150} />
          ) : (
            <span className="view-employees__tax__mid-text">
              {data?.meta?.total} Employees
            </span>
          )
        }
        searchPlaceholder="Search by name"
        onSearch={handleSearch}
        // onFilter={() => {}}
        // filterButtonClassName="view-employees__tax__mid__filter__action"
        fixedHeader
      >
        <TableV2 loading={loading}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Salary</th>
              <th>Yearly Rent Amount</th>
              <th>Tax</th>
              <th>Tax ID</th>
              <th>Tax State</th>
              <th>BVN</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {data?.data?.employees?.map((employee) => {
              return (
                <tr key={employee.id}>
                  <td className="white-space-nowrap">
                    {employee.firstname} {employee.lastname}
                  </td>

                  <td>{Util.formatMoneyString(currency)(employee.salary)}</td>

                  <td style={{ padding: 0 }}>
                    <InputV2
                      type="number"
                      style={{ borderRadius: 0, background: 'transparent' }}
                      placeholder="Enter Yearly Rent"
                      value={yearlyRentAmounts[employee.id]}
                      onChange={setYearlyRentAmounts(employee.id)}
                      loading={
                        employeeLoading[`${employee.id}_yearlyRentAmount`]
                      }
                      disabled={
                        employeeLoading[`${employee.id}_yearlyRentAmount`]
                      }
                      onBlur={(e) => {
                        const value = e.target.value;
                        updateEmployee(
                          employee,
                          true,
                          true,
                        )({
                          target: {
                            name: 'yearlyRentAmount',
                            value: value
                              ? +`${value}`.replace(/[^0-9.]/gi, '')
                              : undefined,
                          },
                        });
                      }}
                      name="yearlyRentAmount"
                      transformValue={(val) => {
                        const num = +`${val}`.replace(/[^0-9.]/gi, '');
                        if (isNaN(num) || val === '') return '';
                        return `${currency} ${num.toLocaleString()}`;
                      }}
                    />
                  </td>

                  <td>
                    {Util.formatMoneyString(currency)(employee.tax?.amount)}
                  </td>

                  <td style={{ padding: 0 }}>
                    <InputV2
                      style={{ borderRadius: 0, background: 'transparent' }}
                      placeholder="Enter Tax ID"
                      defaultValue={employee.taxId}
                      loading={employeeLoading[`${employee.id}_taxId`]}
                      disabled={employeeLoading[`${employee.id}_taxId`]}
                      onBlur={updateEmployee(employee, true, true)}
                      name="taxId"
                    />
                  </td>

                  <td style={{ padding: 0 }}>
                    <SelectInput
                      showSearch="Search States"
                      placeholder="Select State"
                      selected={{ id: employee.taxState }}
                      options={states}
                      displayValue="name"
                      actualValue="id"
                      selectorStyle={{ background: 'none', borderRadius: 0 }}
                      loading={employeeLoading[`${employee.id}_taxState`]}
                      name="taxState"
                      onChange={updateEmployee(employee, true, true)}
                    />
                  </td>

                  <td style={{ padding: 0 }}>
                    <InputV2
                      style={{ borderRadius: 0, background: 'transparent' }}
                      placeholder="Enter BVN"
                      defaultValue={employee.bvn}
                      loading={employeeLoading[`${employee.id}_bvn`]}
                      disabled={employeeLoading[`${employee.id}_bvn`]}
                      name="bvn"
                      onBlur={updateEmployee(employee, true, true)}
                    />
                  </td>

                  <td>
                    <div style={{ display: 'flex', gap: '22px' }}>
                      <StatusChip
                        status={
                          (employee.tax?.amount || 0) > 0
                            ? 'Enabled'
                            : 'Disabled'
                        }
                      />

                      <Switch
                        className="organization-menu__dropdown__item__switch"
                        label={`Tax for ${employee.firstname} ${employee.lastname}`}
                        checked={(employee.tax?.amount || 0) > 0}
                        disabled={
                          !!employeeLoading[`${employee.id}_statutoryDeductions`]
                        }
                        onChange={updateStatus(employee)}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableV2>
      </TableLayout>

      {isEmpty && (
        <TableEmptyState
          text={
            loading
              ? 'Getting employees...'
              : 'Your remittance employees will appear here.'
          }
        />
      )}

      <Pagination
            noun="employees"
            nounOne="employee" refresh={setParams} meta={data?.meta} />
    </div>
  );
};
