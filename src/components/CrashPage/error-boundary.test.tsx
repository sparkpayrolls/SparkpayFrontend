import { fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from './error-boundary.component';

const Broken = () => {
  throw new Error('Cannot read properties of undefined (reading salary)');
};
const Page = () => <p>Payroll list</p>;

describe('ErrorBoundary', () => {
  // React prints every caught error; keep the test output readable
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the page when nothing is wrong', () => {
    render(
      <ErrorBoundary resetKey="/payroll">
        <Page />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Payroll list')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the crash page, with no technical text, when a page throws', () => {
    render(
      <ErrorBoundary resetKey="/payroll">
        <Broken />
      </ErrorBoundary>,
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('This page did not load');
    expect(document.body.textContent).not.toMatch(/undefined|salary|Error/);
    expect(
      screen
        .getByRole('link', { name: 'Contact support' })
        .getAttribute('href'),
    ).toBe('mailto:support@sparkpayhq.com');
  });

  it('reloads when asked', () => {
    const onReload = jest.fn();
    render(
      <ErrorBoundary resetKey="/payroll" onReload={onReload}>
        <Broken />
      </ErrorBoundary>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));

    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('recovers when the person moves to another page', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/payroll">
        <Broken />
      </ErrorBoundary>,
    );

    rerender(
      <ErrorBoundary resetKey="/overview">
        <Page />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Payroll list')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the crash page when the next page is broken too', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/overview">
        <Page />
      </ErrorBoundary>,
    );

    rerender(
      <ErrorBoundary resetKey="/payroll">
        <Broken />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
  });
});
