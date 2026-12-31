import { ReactNode } from 'react';
import Skeleton from 'react-loading-skeleton';

import 'react-loading-skeleton/dist/skeleton.css';

export interface ISingleDetail {
  title: ReactNode;
  details: ReactNode;
  loading?: boolean;
  wide?: boolean;
}

export const SingleDetail = ({
  title,
  details,
  loading,
  wide,
}: ISingleDetail) => {
  return (
    <div
      className={
        wide
          ? 'employee-details-section__single-details employee-details-section__single-details--wide'
          : 'employee-details-section__single-details'
      }
    >
      <div>
        <p className="employee-details__employee-details-text">{title}</p>
        <p className="employee-details__employee-details-text-one">
          {loading && <Skeleton width={100} borderRadius={4} count={1} />}
          {!loading && details}
        </p>
      </div>
    </div>
  );
};
