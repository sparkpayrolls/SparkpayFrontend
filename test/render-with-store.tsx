import { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import type { RootState } from 'src/redux/store';
import AdministratorReducer from 'src/redux/slices/administrator/administrator.slice';
import CompaniesReducer from 'src/redux/slices/companies/companies.slice';
import CountriesReducer from 'src/redux/slices/countries/countries.slice';
import UserReducer from 'src/redux/slices/user/user.slice';

/** Renders with the real reducers, without the copy kept in localStorage. */
export const renderWithStore = (
  ui: ReactElement,
  state: Partial<Omit<RootState, '_persist'>> = {},
) => {
  const store = configureStore({
    reducer: {
      countries: CountriesReducer,
      user: UserReducer,
      administrator: AdministratorReducer,
      companies: CompaniesReducer,
    },
    // Redux Toolkit's type for this rejects the app's own Administrator type;
    // the `state` parameter above is what checks callers.
    preloadedState: state as {},
  });

  return { store, ...render(<Provider store={store}>{ui}</Provider>) };
};
