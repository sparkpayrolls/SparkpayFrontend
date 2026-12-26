import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { notifyError, notifyLoadError } from 'src/helpers/errors/notify-error';
import { EmployeeGroup, PaginationMeta } from 'src/api/types';
import { useSelectItems } from 'src/helpers/hooks/use-select-items.hook';
import { IGroupEmployees } from './group-employees.component';

export const useGroupEmployeeContext = (props: IGroupEmployees) => {
  const { groupId } = props;
  const [loading, setLoading] = useState(false);
  const [paginationMeta, setPaginationMeta] = useState<PaginationMeta>({
    total: 0,
    hasNextPage: false,
    hasPrevPage: false,
    nextPage: null,
    page: 1,
    pageCount: 1,
    pagingCounter: 1,
    perPage: 10,
    previousPage: null,
  });
  const [params, setParams] = useState({
    search: '',
    page: 1,
    limit: 10,
  });
  const [employees, setEmployees] = useState<EmployeeGroup[]>([]);
  const {
    allChecked,
    selected,
    selectAll,
    clearSelection,
    getCheckClickHandler,
    handleCheckAllClick,
    handleSelectAllClick,
  } = useSelectItems(employees.map((employee) => employee.id));

  const getGroupEmployees = useCallback(() => {
    setLoading(true);
    $api.group
      .getGroupEmployees(groupId as string, params)
      .then(({ data, meta = {} }) => {
        setEmployees(data);
        setPaginationMeta((p) => ({ ...p, ...meta }));
      })
      .catch((error) => {
        notifyLoadError(error, 'Employees not loaded');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [groupId, params]);

  useEffect(() => {
    getGroupEmployees();
  }, [getGroupEmployees]);

  const updateParams = (obj: Record<string, unknown>) => {
    setParams({ ...params, ...obj });
  };
  const removeEmployees = (id: string[]) => {
    return () => {
      if (!id.length) {
        return;
      }
      const employee = id.length > 1 ? 'employees' : 'employee';
      setLoading(true);
      $api.employee
        .removeEmployeesFromGroup(groupId as string, id, selectAll)
        .then(() => {
          return getGroupEmployees();
        })
        .then(() => {
          toast.success(`${employee} removed from group successfully`);
          clearSelection();
        })
        .catch((error) => {
          notifyError(
            error,
            id.length > 1
              ? 'Employees not removed from group'
              : 'Employee not removed from group',
          );
        })
        .finally(() => {
          setLoading(false);
        });
    };
  };

  return {
    selected,
    allChecked,
    handleCheckAllClick,
    paginationMeta,
    handleSelectAllClick,
    clearSelection,
    employees,
    selectAll,
    getCheckClickHandler,
    loading,
    setParams,
    updateParams,
    params,
    removeEmployees,
  };
};
