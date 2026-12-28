import { Icon } from './icon.component';
import { IconName } from './icon-paths';

/** The dashboard's outline icon (V-10), in a span that places it. */
export const LookIcon = (props: {
  name: IconName;
  size?: number;
  className?: string;
}) => (
  <span className={`look-icon ${props.className || ''}`.trim()}>
    <Icon name={props.name} size={props.size} />
  </span>
);
