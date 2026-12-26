import { Options as JOptions } from 'jspreadsheet-ce';
import { useRouter } from 'next/router';
import { useRef, useState, useCallback, useEffect } from 'react';
import { toast } from 'react-toastify';
import NiceModal from '@ebay/nice-modal-react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { notifyError } from 'src/helpers/errors/notify-error';
import { useBanks } from 'src/helpers/hooks/use-banks.hook';
import { usePayoutMethods } from 'src/helpers/hooks/use-payout-methods.hook';
import { Util } from 'src/helpers/util';
import { BulkEmployeeAddValidation } from 'src/helpers/validation';
import { useAppSelector } from 'src/redux/hooks';
import { ValidationError } from 'yup';
import {
  UploadEmployeesModal,
  UploadedEmployeeRow,
} from '../Modals/UploadEmployeesModal.component';

export const useEmployeeListContext = () => {
  const router = useRouter();
  const { gotoPayrollCreation } = router.query;
  const administrator = useAppSelector((state) => state.administrator);
  const country = Util.getCountryFromAdministrator(administrator);
  const sheetRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<any>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payoutMethods, loadingPayoutMethods] = usePayoutMethods(country?.id);
  const { banks, loading: loadingBanks } = useBanks({
    all: true,
    country: country?.id,
  });
  const loading = loadingBanks || loadingPayoutMethods;

  const validateAccountDetails = useCallback(
    async (bankId: string, accountNumber: string) => {
      const [payoutMethod] = payoutMethods;
      if (payoutMethod) {
        return $api.payout.validatePayoutMethod(payoutMethod.id, {
          bankId,
          accountNumber,
        });
      }

      return Promise.resolve(null);
    },
    [payoutMethods],
  );

  const getColumnIndex = useCallback((name: string) => {
    switch (name) {
      case 'lastname':
        return 1;

      case 'salary':
        return 2;

      case 'yearlyRentAmount':
        return 3;

      case 'email':
        return 4;

      case 'phoneNumber':
        return 5;
      case 'accountNumber':
        return 7;
      default:
        return 0;
    }
  }, []);

  const setCellError = useCallback(
    (columnIndex: number, rowIndex: number, message: string) => {
      const cell = tableRef.current?.getCell([columnIndex, rowIndex]);

      cell?.classList?.add('error-cell');
      (cell ?? {}).title = message;
    },
    [],
  );
  const clearErrorCells = useCallback(() => {
    Array.prototype.forEach.call(
      document.getElementsByClassName('error-cell'),
      (el) => {
        el.classList.remove('error-cell');
        el.removeAttribute('title');
      },
    );
  }, []);
  const resolveBankId = useCallback(
    async (bank: string) => {
      const isValidObjectId = /^[0-9a-fA-F]{24}$/.test(bank);

      if (isValidObjectId) {
        return bank;
      }

      const foundBank = banks.find((b) => b.name.toLowerCase() === bank.toLowerCase());
      if (foundBank) {
        return foundBank.id;
      }

      if (!country?.id || !bank.trim()) {
        return '';
      }

      try {
        const { data } = await $api.payout.getSupportedBanks(country.id, {
          limit: 1,
          search: bank,
        });
        return data[0]?.id || '';
      } catch {
        return '';
      }
    },
    [banks, country?.id],
  );

  const handleUploadEmployeesClick = useCallback(() => {
    if (isSubmitting) {
      return;
    }

    NiceModal.show(UploadEmployeesModal).then(async (rows) => {
      if (!Array.isArray(rows) || !tableRef.current) {
        return;
      }

      clearErrorCells();
      const employeeRows = rows as UploadedEmployeeRow[];
      const tableRows = employeeRows.map((employee) => [
        employee.firstname,
        employee.lastname,
        employee.salary,
        employee.yearlyRentAmount,
        employee.email,
        employee.phoneNumber,
        employee.bank,
        employee.accountNumber,
        '',
      ]);

      tableRef.current.setData(tableRows);

      await Promise.all(
        employeeRows.map(async (employee, rowIndex) => {
          const accountNumber = employee.accountNumber?.trim();
          const bank = employee.bank?.trim();

          if (!accountNumber) {
            return;
          }

          const bankId = await resolveBankId(bank);
          if (!bankId) {
            if (bank) {
              setCellError(6, rowIndex, 'Choose a bank from the list.');
            }
            return;
          }

          tableRef.current?.setValueFromCoords(6, rowIndex, bankId, true);

          try {
            const res = await validateAccountDetails(bankId, accountNumber);
            if (res) {
              tableRef.current?.setValueFromCoords(
                8,
                rowIndex,
                (res as { accountName: string }).accountName,
                true,
              );
            }
          } catch {
            setCellError(7, rowIndex, 'We could not confirm this account number.');
            setCellError(8, rowIndex, 'Check the bank and account number.');
          }
        }),
      );

      toast.success('Employee sheet loaded. Review data and continue.');
    });
  }, [
    clearErrorCells,
    isSubmitting,
    resolveBankId,
    setCellError,
    validateAccountDetails,
  ]);

  const handleAddRowClick = useCallback(() => {
    tableRef.current?.insertRow(10);
  }, []);

  const handleSubmitClick = useCallback(() => {
    const [payoutMethod] = payoutMethods;
    if (payoutMethod) {
      clearErrorCells();

      // get data from jspreadsheet
      const data = tableRef.current?.getData() || [];
      const payload = [];
      const indexes = {} as Record<string, { index: number }>;

      for (let i = 0; i < data.length; i += 1) {
        const [
          firstname,
          lastname,
          salary,
          yearlyRentAmount,
          email,
          phoneNumber,
          bankId,
          accountNumber,
        ] = data[i];
        if (data[i].some((d: string) => !!d)) {
          const current = {
            firstname,
            lastname,
            salary: salary.replace(/[^\d.]/g, ''),
            yearlyRentAmount: yearlyRentAmount ? yearlyRentAmount.replace(/[^\d.]/g, '') : undefined,
            email,
            phoneNumber:
              phoneNumber === undefined || phoneNumber === null
                ? ''
                : String(phoneNumber),
            payoutMethod: payoutMethod.id,
            payoutMethodMeta: { bankId, accountNumber },
          };

          const index = payload.push(current) - 1;

          indexes[index] = { index: i };
        }
      }

      // only continue if data exists
      if (payload.length) {
        setIsSubmitting(true);
        BulkEmployeeAddValidation.validate(payload, { abortEarly: false })
          .then((employees) => {
            if (employees) {
              return $api.employee.addEmployees({ employees });
            }
          })
          .then(() => {
            toast.success('Employees added successfully.');
            if (gotoPayrollCreation) {
              router.push('/payroll/create');
              return;
            }
            router.push('/employees');
          })
          .catch((err) => {
            if (!(err instanceof ValidationError)) {
              throw err;
            }
            const errors = Util.transformYupErrorsIntoObject(err);
            Object.keys(errors).map((key) => {
              const [index, name] = key.replace(/(\[|\])/g, '').split('.');
              const rowIndex = indexes[index].index;
              const columnIndex = getColumnIndex(name);

              const message = errors[key];
              setCellError(columnIndex, rowIndex, message);
            });
            toast.error(
              'Employees not added. Fix the cells marked in red, then try again.',
              {
                position: 'top-center',
              },
            );
          })
          .catch((err) => {
            const httpError = HttpError.parse(err);
            if (httpError.status === 422) {
              const errors = (httpError.errors as unknown) as Record<
                string,
                Record<string, string>
              >;
              Object.keys(errors).map((index) => {
                Object.keys(errors[index]).map((name) => {
                  setCellError(
                    getColumnIndex(name),
                    indexes[index].index,
                    errors[index][name],
                  );
                });
              });
            }
            notifyError(err, 'Employees not added');
          })
          .finally(() => {
            setIsSubmitting(false);
          });
      }
    }
  }, [
    clearErrorCells,
    getColumnIndex,
    gotoPayrollCreation,
    payoutMethods,
    router,
    setCellError,
  ]);

  useEffect(() => {
    // @ts-ignore
    if (sheetRef.current && !sheetRef.current.jspreadsheet) {
      const ref = sheetRef.current;
      const jspreadsheet = require('jspreadsheet-ce');

      const payoutMeta: Record<string, Record<string, unknown>> = {};

      const options: JOptions = {
        data: [],
        tableOverflow: true,
        tableWidth: '100%',
        tableHeight: 'auto',
        contextMenu: () => null,
        columns: [
          { type: 'text', title: 'First Name', width: 135 },
          { type: 'text', title: 'Last Name', width: 135 },
          {
            type: 'numeric',
            title: 'Salary',
            width: 135,
            mask: 'N #,##.00',
            decimal: '.',
          },
          {
            type: 'numeric',
            title: 'Yearly Rent Amount',
            width: 135,
            mask: 'N #,##.00',
            decimal: '.',
          },
          { type: 'text', title: 'Email (optioinal)', width: 165 },
          {
            type: 'text',
            title: 'Phone (optional)',
            width: 135,
          },
          {
            type: 'dropdown',
            title: 'Bank',
            width: 225,
            autocomplete: true,
            source: banks,
          },
          { type: 'text', title: 'Account Number', width: 130 },
          { type: 'text', readOnly: true, title: 'Account Name', width: 152 },
          // { type: 'calendar', title: 'Available', width: 200 },
          // { type: 'image', title: 'Photo', width: 120 },
          // { type: 'checkbox', title: 'Stock', width: 80 },
          // { type: 'color', width: 100, render: 'square' },
        ],
        onchange(instance, cell, columnIndex, rowIndex, value) {
          cell.classList.remove('error-cell');
          cell.removeAttribute('title');

          if ([6, 7].includes(+columnIndex)) {
            payoutMeta[rowIndex] = {
              ...(payoutMeta[rowIndex] || {}),
              rowIndex,
              [+columnIndex === 6 ? 'bankId' : 'accountNumber']: value,
            };
            const { accountNumber, bankId } = payoutMeta[rowIndex];

            if (accountNumber && bankId) {
              const isValidObjectId = /^[0-9a-fA-F]{24}$/.test(
                bankId as string,
              );
              if (!isValidObjectId) {
                $api.payout
                  .getSupportedBanks(country?.id, { limit: 1, search: bankId })
                  .then(({ data }) => {
                    if (data.length) {
                      tableRef.current?.setValueFromCoords(
                        6,
                        +rowIndex,
                        data[0].id,
                        true,
                      );
                    }
                  })
                  .catch(() => {
                    tableRef.current?.setValueFromCoords(
                      6,
                      +rowIndex,
                      '',
                      true,
                    );
                  });
                return;
              }
              validateAccountDetails(bankId as string, accountNumber as string)
                .then((res) => {
                  if (res) {
                    tableRef.current?.setValueFromCoords(
                      8,
                      +rowIndex,
                      (res as { accountName: string }).accountName,
                      true,
                    );
                  }
                })
                .catch(() => {
                  setCellError(
                    7,
                    +rowIndex,
                    'We could not confirm this account number.',
                  );
                  setCellError(8, +rowIndex, 'Check the bank and account number.');
                });
            }
          }
        },
        minDimensions: [9, 10] as [number, number],
        showIndex: () => false,
      };

      tableRef.current = jspreadsheet(ref, options);

      return () => {
        // @ts-ignore
        ref.jspreadsheet = null;
        return jspreadsheet.destroy(ref);
      };
    }
  }, [
    loading,
    banks,
    getColumnIndex,
    setCellError,
    validateAccountDetails,
    country,
  ]);

  useEffect(() => {
    const id = toast.info(
      'Put your mouse over boxes with red highlight for 2 seconds to see the error.',
      { autoClose: false, closeOnClick: false, draggable: false },
    );

    return () => {
      toast.dismiss(id);
    };
  }, []);

  return {
    handleAddRowClick,
    handleUploadEmployeesClick,
    handleSubmitClick,
    isSubmitting,
    loading,
    sheetRef,
  };
};
