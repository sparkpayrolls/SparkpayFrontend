import { act, render, screen } from '@testing-library/react';
import { toast, ToastContainer } from 'react-toastify';
import { HttpError } from 'src/api/repo/http.error';
import { FormError } from 'src/components/Shared/form-error.component';
import { ERROR_TOAST_MS, notifyError, notifyLoadError } from './notify-error';
import { ERROR_TEXT } from './translate-error';

const offline = {
  isAxiosError: true,
  message: 'Network Error',
  code: 'ERR_NETWORK',
};

describe('notifyError', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    act(() => toast.dismiss());
  });

  it('announces the title and the reason once, however often it fails', async () => {
    render(<ToastContainer />);
    act(() => {
      notifyError(offline, 'Role not saved');
      notifyError(offline, 'Role not saved');
    });

    const alerts = await screen.findAllByRole('alert');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent('Role not saved');
    expect(alerts[0]).toHaveTextContent(ERROR_TEXT.offline);
    expect(alerts[0]).not.toHaveTextContent('Network Error');
  });

  it('stays for 8 seconds', () => {
    const spy = jest.spyOn(toast, 'error').mockReturnValue('id');
    notifyError(new Error('boom'), 'Role not saved');

    expect(ERROR_TOAST_MS).toBe(8000);
    expect(spy.mock.calls[0][1]).toMatchObject({ autoClose: 8000 });
  });

  it('says nothing about a request we cancelled', () => {
    const spy = jest.spyOn(toast, 'error').mockReturnValue('id');
    notifyError({ ...offline, code: 'ERR_CANCELED' }, 'Role not saved');

    expect(spy).not.toHaveBeenCalled();
  });
});

describe('notifyLoadError', () => {
  const answered = (status: number) => ({
    isAxiosError: true,
    message: `Request failed with status code ${status}`,
    response: { status, data: {} },
  });
  afterEach(() => jest.restoreAllMocks());

  it('says when data did not load', () => {
    const spy = jest.spyOn(toast, 'error').mockReturnValue('id');
    notifyLoadError(answered(500), 'Payroll not loaded');
    notifyLoadError(offline, 'Payroll not loaded');

    expect(spy).toHaveBeenCalledTimes(2);
  });

  it.each([401, 403])('stays quiet for %s, which the app handles', (status) => {
    const spy = jest.spyOn(toast, 'error').mockReturnValue('id');
    notifyLoadError(answered(status), 'Payroll not loaded');

    expect(spy).not.toHaveBeenCalled();
  });
});

describe('FormError', () => {
  it('shows nothing until there is an error, then stays', () => {
    const { rerender } = render(<FormError error={null} title="Role not saved" />);
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();

    rerender(
      <FormError
        error={HttpError.parse({
          isAxiosError: true,
          message: 'Request failed with status code 403',
          response: { status: 403, data: {} },
        })}
        title="Role not saved"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Role not saved');
    expect(screen.getByRole('alert')).toHaveTextContent(ERROR_TEXT.access);
    expect(screen.getByRole('alert')).not.toHaveTextContent('403');
  });

  it('uses the session title when the session ended', () => {
    render(
      <FormError
        error={{ isAxiosError: true, response: { status: 401 } }}
        title="Role not saved"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Please log in again');
  });
});
