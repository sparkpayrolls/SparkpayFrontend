import classNames from 'classnames';
import { isFeatureOn } from 'src/helpers/features';
import { SparkEmptySheet } from '../Icon/spark-icon.component';
import { FileStorageSVG } from '../svg';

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
      {isFeatureOn('newLook') ? <SparkEmptySheet /> : <FileStorageSVG />}
      <span className="table-empty-state__text">{text ?? 'No data'}</span>
    </div>
  );
};
