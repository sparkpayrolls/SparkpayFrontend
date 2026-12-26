import { ERROR_TEXT } from 'src/helpers/errors/translate-error';
import { HttpError } from './http.error';

const axiosError = (over: Record<string, unknown> = {}) => ({
  isAxiosError: true,
  message: 'Request failed with status code 400',
  config: { url: '/roles', method: 'post' },
  ...over,
});

describe('HttpError.parse', () => {
  it('shows safe words and keeps the raw text apart', () => {
    const error = HttpError.parse(
      axiosError({
        response: { status: 400, data: { message: 'E11000 dup key: roles' } },
      }),
    );

    expect(error).toBeInstanceOf(Error);
    expect(error.status).toBe(400);
    expect(error.message).toBe(ERROR_TEXT.request);
    expect(error.rawMessage).toBe('E11000 dup key: roles');
  });

  it('handles an HTML answer', () => {
    const error = HttpError.parse(
      axiosError({ response: { status: 502, data: '<html>Bad gateway' } }),
    );

    expect(error.message).toBe(ERROR_TEXT.server);
    expect(error.errors).toEqual({});
  });

  it('handles no answer', () => {
    const error = HttpError.parse(
      axiosError({ message: 'Network Error', code: 'ERR_NETWORK' }),
    );

    expect(error.status).toBe(0);
    expect(error.message).toBe(ERROR_TEXT.offline);
  });

  it('reads the reference from the header', () => {
    const error = HttpError.parse(
      axiosError({
        response: { status: 500, headers: { 'x-request-id': 'abc-123' } },
      }),
    );

    expect(error.message).toMatch(/Reference abc-123\.$/);
  });

  it('rewords field errors', () => {
    const error = HttpError.parse(
      axiosError({
        response: {
          status: 422,
          data: { message: 'Validation Error', errors: { name: 'name should not be empty' } },
        },
      }),
    );

    expect(error.errors).toEqual({ name: 'This is required.' });
  });

  it.each([new TypeError('x is not a function'), 'text', undefined, null])(
    'never lets a bug in our code through: %s',
    (bug) => {
      expect(HttpError.parse(bug).message).toBe(ERROR_TEXT.server);
    },
  );

  it('leaves an error it already translated alone', () => {
    const error = new HttpError('Safe words', 400, {});
    expect(HttpError.parse(error)).toBe(error);
  });
});
