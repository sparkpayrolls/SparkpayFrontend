import classNames from 'classnames';
import { SparkEmptySheet } from '../Icon/spark-icon.component';

export const TableEmptyState = ({
  text,
  ...props
}: {
  text?: string;
  className?: string;
}) => {
  const className = classNames('table-empty-state', props.className);

  return (
    <div className={className}>
      <SparkEmptySheet />
      <span className="table-empty-state__text">{text ?? 'No data'}</span>
    </div>
  );
};
