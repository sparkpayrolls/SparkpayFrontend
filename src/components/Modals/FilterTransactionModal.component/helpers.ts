import type { Moment } from 'moment';
import { NiceModalHandler } from '@ebay/nice-modal-react';
import { FormikProps } from 'formik';
import { IFilterTransactionModal } from './types';

export const useLogic = (props: IFilterTransactionModal) => {
  const { initialParams = {}, filter } = props;
  const initialValues = {
    transactionMethod: 'all',
    createdAt: [],
    period: 'all-time',
    ...initialParams,
  };

  const getFormSubmitHandler = (modal: NiceModalHandler) => {
    return (values: typeof initialValues) => {
      if (filter) {
        filter(values);
      }
      modal.hide();
    };
  };

  const getFormContext = (props: FormikProps<typeof initialValues>) => {
    const { values, setValues } = props;
    const getSelectChangeHandler = (name: keyof typeof values) => {
      return (value: string) => {
        setValues({ ...values, [name]: value });
      };
    };
    const getDatePickerChangeHandler = () => {
      return (value: unknown, shown: string | string[]) => {
        const days = (Array.isArray(value) ? value : [value]) as Moment[];
        // the server wants 2026-12-28, not the words in the box
        const createdAt = (Array.isArray(shown) ? shown : [shown]).map(
          (text, index) => (text ? days[index].format('YYYY-MM-DD') : ''),
        );

        setValues({ ...values, createdAt });
      };
    };
    const handleResetButtonClick = (event: { preventDefault: () => void }) => {
      event.preventDefault();
      setValues({
        transactionMethod: 'all',
        createdAt: [],
        period: 'all-time',
      });
    };
    const transactionMethodOptions = [
      { label: 'All', value: 'all' },
      { label: 'Bank', value: 'bank' },
      { label: 'Card', value: 'card' },
      { label: 'Balance', value: 'balance' },
    ];
    const periodOptions = [
      { label: 'All time', value: 'all-time' },
      { label: 'Specific day', value: 'specific-date' },
      { label: 'Custom period', value: 'date-range' },
    ];

    return {
      periodOptions,
      ...props,
      transactionMethodOptions,
      getDatePickerChangeHandler,
      getSelectChangeHandler,
      handleResetButtonClick,
    };
  };

  return { initialValues, getFormContext, getFormSubmitHandler };
};
