/* eslint-disable no-unused-vars */
import { LookIcon } from '@/components/Icon/look-icon.component';
import classNames from 'classnames';
import Image from 'next/image';
import { PropsWithChildren, useState } from 'react';
import { Util } from 'src/helpers/util';
import search_icon from '../../../public/svgs/search-icon.svg';
import { Button } from '../Button/Button.component';
import { Pages, SkeletonRows, TableMessage } from '../Controls';
import { perPageChoices } from '../Pagination/pagination.component';
import { IKebabItem, KebabMenu } from '../KebabMenu/KebabMenu.component';
import { ITable, ITablePagination, ITablev2, ITR } from '../types';
import { Dropdown } from 'antd';
import { SearchForm } from '../Form/search.form';
import { IF } from '../Misc/if.component';

export const TR = (props: PropsWithChildren<ITR>) => {
  return (
    <tr>
      <th>
        <input
          type="checkbox"
          checked={props.checked}
          onChange={props.onChange}
        />
      </th>
      {props.children}
    </tr>
  );
};

/** V-19: the shared Pages under the table, with the same refresh as before. */
const TablePagination = (
  props: ITablePagination & { noun: string; nounOne?: string },
) => {
  const refresh = (page: number, perPage: number) => {
    props.refresh && props.refresh(page, perPage);
    props.refreshV2 && props.refreshV2({ page, limit: perPage });
  };

  return (
    <Pages
      className="table-component__pagination"
      page={props.page}
      perPage={props.perPage}
      total={props.total}
      noun={props.noun}
      nounOne={props.nounOne}
      perPageChoices={perPageChoices(props.perPage)}
      onPage={(page) => refresh(page, props.perPage)}
      onPerPage={(perPage) => {
        const numberOfPages = Math.max(1, Math.ceil(props.total / perPage));
        refresh(Math.min(props.page, numberOfPages), perPage);
      }}
    />
  );
};

const searchFunc = Util.debounce(
  (func: (_?: number, _1?: number, _2?: string) => void, search: string) => {
    func(undefined, undefined, search);
  },
  500,
);

export const Table = (props: ITable) => {
  const [search, setSearch] = useState('');

  const refresh = (page?: number, perPage?: number, all?: boolean) => {
    props.refresh && props.refresh(page, perPage, search, all);
  };
  // a search that finds nobody offers to clear it, from the first page
  const clearSearch = () => {
    setSearch('');
    if (props.refreshV2) props.refreshV2({ search: '', page: 1 });
    else props.refresh && props.refresh(1, undefined, '');
  };

  const menu = (
    <SearchForm
      placeholder="Search by name"
      value={search}
      onChange={(event) => {
        setSearch(event.target.value);
        if (props.refreshV2)
          searchFunc(() => {
            props.refreshV2 && props.refreshV2({ search: event.target.value });
          }, event.target.value);
        else searchFunc(props.refresh || (() => {}), event.target.value);
      }}
    />
  );

  return (
    <div
      className={`table-component${
        props.isLoading ? ' table-component--loading' : ''
      }`}
    >
      <IF
        condition={
          !!props.title ||
          !props.isNotSearchable ||
          !!props.onFilterClick ||
          !!props.kebabMenuItems?.length
        }
      >
        <div className="table-component__tool-bar">
          {props.title && (
            <p className="table-component__table-title">{props.title}</p>
          )}

          <div
            style={{
              // minWidth: '45%',
              display: 'flex',
              gridColumnGap: 16,
              alignItems: 'center',
            }}
          >
            <IF condition={!props.isNotSearchable}>
              <div className="table-component__search">
                <SearchForm
                  placeholder="Search by name"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    if (props.refreshV2)
                      searchFunc(() => {
                        props.refreshV2 &&
                          props.refreshV2({ search: event.target.value });
                      }, event.target.value);
                    else
                      searchFunc(
                        props.refresh || (() => {}),
                        event.target.value,
                      );
                  }}
                />
              </div>

              <Dropdown
                overlay={menu}
                trigger={['click']}
                overlayClassName="employee-dropdown"
              >
                <button className="table-component__search-btn">
                  <LookIcon
                    name="search"
                    size={18}
                  />
                </button>
              </Dropdown>
            </IF>

            <IF condition={props.onFilterClick}>
              <button
                className="table-component__filter-btn"
                onClick={props.onFilterClick}
              >
                <span>Filter</span> <FilterSVG />
              </button>
            </IF>

            <IF condition={props.kebabMenuItems?.length}>
              <div
                style={{
                  padding: '0.2rem',
                  border: '1px solid var(--field)',
                  borderRadius: '4px',
                }}
              >
                <KebabMenu items={props.kebabMenuItems as IKebabItem[]} />
              </div>
            </IF>

            <IF condition={props.buttons}>
              <div className="table-component__buttons">
                {props.buttons?.map((button, i) => {
                  return (
                    <Button
                      key={`${button.label}-${i}`}
                      label={button.label}
                      type="button"
                      element={button.href ? 'a' : undefined}
                      href={button.href}
                      onClick={button.action ? button.action : undefined}
                      primary={button.primary}
                      disabled={button.disabled}
                      showSpinner={button.loading}
                    />
                  );
                })}
              </div>
            </IF>

            <IF condition={props.appendToolBar}>
              <div>{props.appendToolBar}</div>
            </IF>
          </div>
        </div>
      </IF>

      <IF
        condition={
          props.selectAllNoun &&
          props.allChecked &&
          (props.paginationMeta?.total || 0) >
            (props.paginationMeta?.perPage || 0)
        }
      >
        <p className="table-component__select-all-alert d-flex justify-content-center align-items-center px-1">
          <span className="message">
            All{' '}
            {Util.formatMoneyNumber(
              (props.shouldClearSelection
                ? props.paginationMeta?.total
                : props.paginationMeta?.perPage) || 0,
              0,
            )}{' '}
            {props.selectAllNoun}{' '}
            <IF condition={!props.shouldClearSelection}>on this page</IF> are
            selected.
          </span>

          <button
            onClick={
              props.shouldClearSelection
                ? props.onClearSelection
                : props.onSelectAll
            }
            className="button p-1"
          >
            <IF condition={props.shouldClearSelection}>Clear Selection</IF>
            <IF condition={!props.shouldClearSelection}>
              Select all{' '}
              {Util.formatMoneyNumber(props.paginationMeta?.total || 0, 0)}{' '}
              {props.selectAllNoun}
            </IF>
          </button>
        </p>
      </IF>

      <div className="table-component__table-container">
        <table>
          <thead className="table-component__thead">
            {!props.isNotSelectable && (
              <TR checked={props.allChecked} onChange={props.onCheckAllClick}>
                {props.headerRow.map((item, key) => {
                  return <th key={`th_${key}`}>{item}</th>;
                })}
              </TR>
            )}
            {props.isNotSelectable && (
              <tr>
                {props.headerRow.map((item, key) => {
                  return <th key={`th_${key}`}>{item}</th>;
                })}
              </tr>
            )}
          </thead>

          {props.children()}
        </table>
        {props.isEmpty && (
          <TableStates
            loading={!!props.isLoading}
            failed={!!props.loadFailed}
            filtered={props.isFiltered ?? !!search}
            emptyText={props.emptyStateText}
            onRetry={props.onRetry}
            onClearFilters={props.onClearFilters ?? clearSearch}
          />
        )}
      </div>

      {props.paginationMeta && !props.isEmpty && !props.loadFailed && (
        <TablePagination
          {...props.paginationMeta}
          noun={props.pageNoun || props.selectAllNoun || 'results'}
          refresh={refresh}
          refreshV2={props.refreshV2}
        />
      )}
    </div>
  );
};

/**
 * V-19: what an empty table says. Loading shows grey bars; could not load
 * offers Try again; a filter that finds nobody offers Clear the filters;
 * otherwise the list has nothing yet.
 */
const TableStates = ({
  loading,
  failed,
  filtered,
  emptyText,
  onRetry,
  onClearFilters,
}: {
  loading: boolean;
  failed: boolean;
  filtered: boolean;
  emptyText?: string;
  onRetry?(): void;
  onClearFilters?(): void;
}) => {
  if (loading) {
    return (
      <div className="table-component__empty-state" role="status">
        <span className="sr-only">Getting data</span>
        <table aria-hidden="true" className="table-component__skeleton">
          <tbody>
            <SkeletonRows columns={4} rows={5} />
          </tbody>
        </table>
      </div>
    );
  }
  if (failed) {
    return (
      <TableMessage
        alert
        title="This list did not load"
        text="Check your connection and try again."
        action={
          onRetry && (
            <button type="button" className="button button--secondary" onClick={onRetry}>
              Try again
            </button>
          )
        }
      />
    );
  }
  if (filtered) {
    return (
      <TableMessage
        title="Nobody matches"
        text="Try another search or clear the filters."
        action={
          onClearFilters && (
            <button
              type="button"
              className="button button--secondary"
              onClick={onClearFilters}
            >
              Clear the filters
            </button>
          )
        }
      />
    );
  }

  return (
    <div className="table-component__empty-state">
      <FileStorageSVG />
      <span className="table-component__empty-state--text">
        {emptyText ?? 'Nothing here yet'}
      </span>
    </div>
  );
};

const FilterSVG = () => (
  <LookIcon
    name="adjustments-horizontal"
    size={18}
  />
);

const FileStorageSVG = () => (
  <svg
    width="100"
    height="100"
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <g clipPath="url(#clip0)">
      <path
        d="M90.0148 33.0825H43.09C41.5263 33.0823 40.0324 32.4352 38.963 31.2945L32.9152 24.8468C31.8439 23.7051 30.3477 23.0582 28.782 23.0601H9.08255C5.95737 23.0601 3.42383 25.5936 3.42383 28.7188V91.8285C3.42383 94.9572 5.96006 97.4935 9.08876 97.4935H90.0039C93.1326 97.4935 95.6688 94.9572 95.6688 91.8285V38.7414C95.6688 35.6179 93.1382 33.0852 90.0148 33.0825Z"
        fill="var(--art-gold)"
      />
      <path
        d="M16.9678 3.791C16.9678 3.08124 17.5432 2.50586 18.2529 2.50586H84.4536C85.1634 2.50586 85.7387 3.08124 85.7387 3.791V62.7962C85.7387 63.506 85.1634 64.0814 84.4536 64.0814H18.2529C17.5431 64.0814 16.9678 63.506 16.9678 62.7962V3.791Z"
        fill="var(--art-blue)"
      />
      <path
        d="M13.3579 9.50828C13.3579 8.79852 13.9333 8.22314 14.6431 8.22314H78.7497C79.4595 8.22314 80.0349 8.79852 80.0349 9.50829V66.4207C80.0349 67.1305 79.4595 67.7059 78.7497 67.7059H14.643C13.9333 67.7059 13.3579 67.1305 13.3579 66.4207V9.50828Z"
        fill="var(--art-pale)"
      />
      <path
        d="M20.8975 16.7871C20.8975 16.2348 21.3452 15.7871 21.8975 15.7871H71.4981C72.0504 15.7871 72.4981 16.2348 72.4981 16.7871V17.4945C72.4981 18.0468 72.0504 18.4945 71.4981 18.4945H21.8975C21.3452 18.4945 20.8975 18.0468 20.8975 17.4945V16.7871Z"
        fill="var(--art-blue)"
      />
      <path
        d="M20.8975 25.3877C20.8975 24.8354 21.3452 24.3877 21.8975 24.3877H71.4981C72.0504 24.3877 72.4981 24.8354 72.4981 25.3877V26.0951C72.4981 26.6474 72.0504 27.0951 71.4981 27.0951H21.8975C21.3452 27.0951 20.8975 26.6474 20.8975 26.0951V25.3877Z"
        fill="var(--art-blue)"
      />
      <path
        d="M20.8975 33.9878C20.8975 33.4355 21.3452 32.9878 21.8975 32.9878H71.4981C72.0504 32.9878 72.4981 33.4355 72.4981 33.9878V34.6952C72.4981 35.2474 72.0504 35.6952 71.4981 35.6952H21.8975C21.3452 35.6952 20.8975 35.2474 20.8975 34.6952V33.9878Z"
        fill="var(--art-blue)"
      />
      <path
        d="M94.3442 42.1611H43.0837C41.524 42.1611 40.0334 42.8049 38.964 43.9404L32.9137 50.3637C31.8445 51.4992 30.3539 52.143 28.794 52.143H5.65893C2.53375 52.1432 0.000206938 54.6765 0 57.8017C0 57.9737 0.00786365 58.1455 0.023384 58.3166L2.95032 92.3422C3.21644 95.2594 5.66266 97.4925 8.59207 97.4925H90.4976C93.4272 97.4925 95.8736 95.2588 96.1394 92.3412L99.976 48.3358C100.261 45.2236 97.9689 42.4697 94.8568 42.1847C94.6862 42.1692 94.5153 42.1613 94.3442 42.1611Z"
        fill="var(--art-amber)"
      />
    </g>
    <defs>
      <clipPath id="clip0">
        <rect width="100" height="100" fill="var(--on-brand)" />
      </clipPath>
    </defs>
  </svg>
);

export const TableV2 = (props: PropsWithChildren<ITablev2>) => {
  const { loading, className, ...tableProps } = props;

  const tableClass = classNames('table', className, {
    'table--loading': loading,
  });

  return <table className={tableClass} {...tableProps} />;
};
