import classNames from 'classnames';
import { Icon } from '../Icon/icon.component';

type Props = {
  value: string;
  onChange: (_value: string) => void;
  /** Shown in the box and read as its name */
  placeholder: string;
  className?: string;
};

/** The search box in a table toolbar: 40px with the icon on the right. */
export const SearchBox = ({ value, onChange, placeholder, className }: Props) => (
  <div className={classNames('sp-search', className)}>
    <input
      type="search"
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
    <Icon name="search" size={18} />
  </div>
);
