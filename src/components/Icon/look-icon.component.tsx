import { ReactElement } from 'react';
import { isFeatureOn } from 'src/helpers/features';
import { Icon } from './icon.component';
import { IconName } from './icon-paths';

/** The new icon in the new look (V-10), or today's drawing in the old one. */
export const LookIcon = (props: {
  name: IconName;
  size?: number;
  className?: string;
  old: ReactElement;
}) =>
  isFeatureOn('newLook') ? (
    <span className={`look-icon ${props.className || ''}`.trim()}>
      <Icon name={props.name} size={props.size} />
    </span>
  ) : (
    props.old
  );
