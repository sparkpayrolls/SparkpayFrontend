import { chartColors } from 'src/helpers/chart-colors';
import { usePageTheme } from 'src/helpers/theme';
import { FormikHelpers, FormikProps } from 'formik';
import { omit } from 'lodash';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { failForm } from 'src/helpers/errors/fail-form';
import { notifyError, notifyLoadError } from 'src/helpers/errors/notify-error';
import { RemittanceTabProps } from './types';
import { PaginateParams, SalaryBreakdown } from 'src/api/types';
import cloneDeep from 'lodash.clonedeep';
import { useCallback, useEffect, useState } from 'react';
import { Util } from 'src/helpers/util';
import { useAppDispatch, useAppSelector } from 'src/redux/hooks';
import _isEmpty from 'lodash.isempty';
import pick from 'lodash/pick';
import { ManageTaxStatesModal } from '../Modals/ManageTaxStatesModal.component';
import NiceModal from '@ebay/nice-modal-react';
import { commitAministrator } from 'src/redux/slices/administrator/administrator.slice';

export const useRemittanceTabContext = (
  props: RemittanceTabProps,
  remittance = 'tax',
) => {
  const dispatch = useAppDispatch();
  const administrator = useAppSelector((state) => state.administrator);
  const settings: Record<string, string> = props.organizationDetails
    .organization?.statutoryDeductions?.[remittance] as Record<string, string>;
  let initialValues: Record<string, string> = {
    status: settings?.enabled ? 'Enabled' : 'Disabled',
  };
  if (remittance === 'tax') {
    initialValues = {
      ...initialValues,
      taxId: (settings?.taxId || '').toString(),
      taxState: (settings?.taxState || '').toString(),
      taxRate: (settings?.taxRate || 0.05).toString(),
      taxType: (settings?.taxType || 'paye').toString(),
      healthRelief: (settings?.healthRelief || 0).toString(),
    };
  }

  if (remittance === 'nhf') {
    initialValues = {
      ...initialValues,
      nhfId: (settings?.nhfId || '').toString(),
    };
  }

  if (remittance === 'nsitf') {
    initialValues = {
      ...initialValues,
      nsitfId: (settings?.nsitfId || '').toString(),
    };
  }

  if (remittance === 'nhis') {
    initialValues = {
      ...initialValues,
      nhisId: (settings?.nhisId || '').toString(),
    };
  }

  if (remittance === 'pension') {
    initialValues = {
      ...initialValues,
      pensionId: (settings?.pensionId || '').toString(),
      pensionType: (settings?.pensionType || 'deduct').toString(),
      pfa: (settings?.pfa || '').toString(),
    };
  }

  if (settings?.addToCharge) {
    initialValues.status = 'Remit';
  }

  const handleSubmit = async (
    values: typeof initialValues,
    helpers: FormikHelpers<typeof initialValues>,
  ) => {
    const toast = (await import('react-toastify')).toast;
    helpers.setSubmitting(true);
    helpers.setStatus(undefined);
    try {
      if (!props.organizationDetails.canEdit) {
        return;
      }
      const update = {
        statutoryDeductions: {
          ...(props.organizationDetails.organization?.statutoryDeductions ||
            {}),
          [remittance]: {
            ...omit(values, ['status']),
            enabled: ['Enabled', 'Remit'].includes(values.status),
            addToCharge: values.status === 'Remit',
          },
        },
      };

      await $api.company.updateCompanyById(
        props.organizationDetails.organization?.id || '',
        update,
      );
      toast.success('Remittance details updated successfully.');
      return true;
    } catch (error) {
      failForm(error, 'Remittance details not saved', values, helpers);
    } finally {
      helpers.setSubmitting(false);
    }
  };

  const handleManageTaxStates = (
    formik: FormikProps<typeof initialValues>,
  ) => () => {
    NiceModal.show(ManageTaxStatesModal, {
      taxStates:
        props.organizationDetails.organization?.statutoryDeductions?.tax
          ?.taxStates ?? [],
      states: props.organizationDetails.states,
    }).then(async (res) => {
      if (res) {
        formik.setFieldValue('taxStates', res);
        // the result of handleSubmit: only true when the server saved it
        const saved: unknown = await formik.submitForm();
        if (saved && administrator) {
          dispatch(
            commitAministrator({
              ...administrator,
              company: {
                ...administrator.company,
                statutoryDeductions: {
                  ...administrator.company.statutoryDeductions,
                  tax: {
                    enabled: false,
                    addToCharge: false,
                    ...(administrator.company.statutoryDeductions?.tax ?? {}),
                    taxStates: res,
                  },
                },
              },
            }),
          );
        }
      }
    });
  };

  return {
    initialValues,
    taxStates: administrator?.company?.statutoryDeductions?.tax
      ?.taxStates as Record<string, string>[],
    handleSubmit,
    handleManageTaxStates,
  };
};

export const useSalaryBreakdownContext = (props: RemittanceTabProps) => {
  const { organization, loading, canEdit } = props.organizationDetails;
  const [breakdown, setBreakdown] = useState<SalaryBreakdown[]>([]);
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState(false);
  const colors = chartColors(usePageTheme()).slices;
  const chartValues: number[] = [];
  const chartLabels: string[] = [];
  const backgroundColors: string[] = [];
  const _breakdown = breakdown.filter(
    (b) => b.name && Number.isFinite(b.value),
  );
  const totalBreakDown = _breakdown.reduce((a, c) => a + c.value, 0);
  const canSave =
    _breakdown.length &&
    totalBreakDown === 100 &&
    (!organization?.salaryBreakdown?.length ||
      cloneDeep(_breakdown)
        .reverse()
        .some((b) => {
          return (
            organization?.salaryBreakdown?.findIndex(
              (_b) => b.name === _b.name && b.value === _b.value,
            ) === -1
          );
        }));

  _breakdown.forEach((b, i) => {
    chartLabels.push(b.name);
    chartValues.push(b.value);
    backgroundColors.push(colors[i % 3]);
  });

  const addBreakdown = () => {
    setBreakdown(_breakdown.concat({ name: '', value: 0 }));
  };

  const handleBreakdown = (i: number) => {
    return (val: Record<string, unknown>) => {
      const b = cloneDeep(breakdown);

      b[i] = val as SalaryBreakdown;
      setBreakdown(b);
    };
  };

  const handleBreakdownDelete = (i: number) => {
    return () => {
      const b = cloneDeep(breakdown);
      b.splice(i, 1);

      setBreakdown(b);
    };
  };

  const savBreakdown = async () => {
    if (!props.organizationDetails.canEdit) {
      return;
    }
    setSaving(true);
    const toast = (await import('react-toastify')).toast;
    try {
      await $api.company.updateCompanyById(
        props.organizationDetails.organization?.id || '',
        { salaryBreakdown: _breakdown.map((b) => pick(b, ['name', 'value'])) },
      );
      toast.success('Salary Breakdown updated successfully.');
    } catch (error) {
      const { errors, status } = HttpError.parse(error);
      const reason = errors.salaryBreakdown;

      notifyError(
        typeof reason === 'string' ? new HttpError(reason, status, {}) : error,
        'Salary breakdown not saved',
      );
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    setBreakdown(organization?.salaryBreakdown || []);
  }, [organization?.salaryBreakdown]);

  return {
    loading,
    canEdit,
    saving,
    edit,
    setEdit,
    canSave,
    addBreakdown,
    handleBreakdown,
    handleBreakdownDelete,
    savBreakdown,
    breakdown,
    organization,
    chartLabels,
    chartValues,
    backgroundColors,
    _breakdown,
    totalBreakDown,
  };
};

export const useRemittanceEmployeesTabContext = () => {
  const administrator = useAppSelector((state) => state.administrator);
  const [params, setParams] = useState<PaginateParams>({});
  // eslint-disable-next-line no-undef
  const [data, setData] = useState<Awaited<
    ReturnType<typeof $api.payroll.getRemittanceEmployees>
  > | null>(null);
  const [loading, setLoading] = useState(true);
  const [employeeLoading, setEmployeeLoading] = useState<
    Record<string, boolean>
  >({});
  const currency = Util.getCurrencySymbolFromAdministrator(administrator);
  const isEmpty = (data?.meta?.total || 0) <= 0;
  const [yearlyRentAmounts, setYearlyRentAmounts] = useState<Record<string, number>>({});

  const getEmployees = useCallback(() => {
    setLoading(true);
    return $api.payroll
      .getRemittanceEmployees(params)
      .then((data) => {
        setData(data);
        setYearlyRentAmounts(data.data.employees.reduce((acc, employee) => {
          acc[employee.id] = employee.yearlyRentAmount || 0;
          return acc;
        }, {} as Record<string, number>));
      })
      .catch((error) => {
        notifyLoadError(error, 'Employees not loaded');
      })
      .finally(() => setLoading(false));
  }, [params]);
  const handleSearch = (search: string) => {
    setParams({ ...params, search });
  };
  const startLoadingEmployee = (employee: string) => {
    setEmployeeLoading((e) => ({ ...e, [employee]: true }));

    return () => {
      setEmployeeLoading((e) => ({ ...e, [employee]: false }));
    };
  };
  const updateEmployee = (
    // @ts-ignore
    employee: typeof data.data.employees[0],
    shouldRefresh = false,
    skipIfEmpty = false,
  ) => {
    return (ev: any) => {
      if (
        ev.target.value === employee[ev.target.name as 'taxId'] ||
        (skipIfEmpty && typeof ev.target.value !== 'number' && _isEmpty(ev.target.value))
      ) {
        return;
      }
      const stopLoadingEmployee = startLoadingEmployee(
        `${employee.id}_${ev.target.name}`,
      );

      return $api.employee
        .updateSingleEmployee(employee.id, {
          [ev.target.name]: ev.target.value,
        })
        .then(() => {
          if (shouldRefresh) {
            return getEmployees();
          }
        })
        .catch((error) => {
          notifyError(error, 'Employee details not saved');
        })
        .finally(stopLoadingEmployee);
    };
  };
  const updateStatus = (
    // @ts-ignore
    employee: typeof data.data.employees[0],
    remittance = 'tax',
  ) => {
    return (enabled: boolean) => {
      updateEmployee(
        employee,
        true,
      )({
        target: {
          name: 'statutoryDeductions',
          value: {
            ...(employee.statutoryDeductions || {}),
            [remittance]: {
              ...((employee.statutoryDeductions || {})[remittance] || {}),
              enabled,
            },
          },
        },
      });
    };
  };

  useEffect(() => {
    getEmployees();
  }, [getEmployees]);

  return {
    updateStatus,
    updateEmployee,
    handleSearch,
    isEmpty,
    currency,
    employeeLoading,
    loading,
    data,
    yearlyRentAmounts,
    setYearlyRentAmounts: (id: string) => (ev: any) => {
      setYearlyRentAmounts((prev) => ({ ...prev, [id]: ev.target.value }));
    },
    setParams,
  };
};
