import { LookIcon } from '@/components/Icon/look-icon.component';
import { ChangeEventHandler, FormEventHandler } from 'react';
import { InputV2 } from '../Input/Input.component';

interface ISearchForm {
  placeholder?: string;
  onChange?: ChangeEventHandler<HTMLInputElement>;
  value?: string | number | readonly string[];
  onSubmit?: FormEventHandler<HTMLFormElement>;
}

export const SearchForm = (props: ISearchForm) => {
  const {
    placeholder = 'Search...',
    onChange,
    value,
    onSubmit = (e) => {
      e.preventDefault();
    },
  } = props;
  return (
    <form className="search-component" onSubmit={onSubmit}>
      <InputV2
        value={value}
        type="search"
        placeholder={placeholder}
        onChange={onChange}
      />
      <LookIcon
        name="search"
        size={18}
        className="search-icon"
      />
    </form>
  );
};
