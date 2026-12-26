import classNames from 'classnames';
import { IStatusChip } from '../types';

export const StatusChip = (props: IStatusChip) => {
  const className = classNames('status-chip', {
    [`status-chip--${props.status}`]: !!props.status,
  });

  return (
    <span className={className}>
      <span className="status-chip__indicator"></span>{' '}
      <span
        className={classNames('status-chip__text', {
          'status-chip__text--label': !!props.label,
        })}
      >
        {props.label || props.status}
      </span>
    </span>
  );
};
