import { act, fireEvent, render, screen } from '@testing-library/react';
import { Formik } from 'formik';
import { FormikError } from 'src/components/Shared/formik-error.component';
import { failForm } from './fail-form';
import { ERROR_TEXT } from './translate-error';

const apiError = (status: number, data: unknown = {}) => ({
  isAxiosError: true,
  message: `Request failed with status code ${status}`,
  response: { status, data },
  config: { url: '/roles', method: 'post' },
});

const renderForm = (submit: () => Promise<void>) =>
  render(
    <Formik
      initialValues={{ email: '' }}
      onSubmit={async (values, helpers) => {
        helpers.setStatus(undefined);
        try {
          await submit();
        } catch (error) {
          failForm(error, 'Role not saved', values, helpers);
        }
      }}
    >
      {({ handleSubmit, errors }) => (
        <form onSubmit={handleSubmit}>
          <p data-testid="email-error">{errors.email}</p>
          <FormikError />
          <button type="submit">Save</button>
        </form>
      )}
    </Formik>,
  );

const save = async () => {
  await act(async () => {
    fireEvent.click(screen.getByText('Save'));
  });
};

describe('failForm', () => {
  it('keeps the reason on the form, in plain words, until the next try', async () => {
    const submit = jest
      .fn()
      .mockRejectedValueOnce(apiError(500, { message: 'E11000 duplicate key' }))
      .mockResolvedValueOnce(undefined);
    renderForm(submit);

    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('Role not saved');
    expect(screen.getByRole('alert')).toHaveTextContent(ERROR_TEXT.server);
    expect(screen.getByRole('alert')).not.toHaveTextContent('E11000');

    await save();
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('puts a problem with a field under that field only', async () => {
    renderForm(() =>
      Promise.reject(
        apiError(422, { errors: { email: 'email must be an email' } }),
      ),
    );

    await save();
    expect(screen.getByTestId('email-error')).toHaveTextContent(
      'Enter a valid email address.',
    );
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });

  it('still says something when the problem is not a field on the form', async () => {
    renderForm(() =>
      Promise.reject(
        apiError(422, { errors: { country: 'country must be a mongodb id' } }),
      ),
    );

    await save();
    expect(screen.getByRole('alert')).toHaveTextContent('Role not saved');
    expect(screen.getByRole('alert')).toHaveTextContent(ERROR_TEXT.validation);
  });
});
