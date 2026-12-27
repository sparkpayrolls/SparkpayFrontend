import { AxiosError } from 'axios';
import {
  ErrorKind,
  translateError,
  translateFieldErrors,
} from 'src/helpers/errors/translate-error';

interface HttpErrorExtras {
  rawMessage?: string;
  kind?: ErrorKind;
  title?: string;
  problems?: string[];
}

interface ApiErrorBody {
  message?: unknown;
  code?: unknown;
  requestId?: unknown;
  errors?: unknown;
  problems?: unknown;
}

const asText = (value: unknown) =>
  typeof value === 'string' ? value : undefined;

export class HttpError extends Error {
  public isHttpException = true;
  public name = 'HttpException';

  /** What the API or network really said. For debugging: never show this. */
  public rawMessage?: string;
  public kind: ErrorKind;
  public title?: string;
  /** Short codes, such as `over_max_term`. Turn them into words to show. */
  public problems: string[];

  constructor(
    /** Safe to show to a client. */
    public message: string,
    // eslint-disable-next-line no-unused-vars
    public status: number,
    // eslint-disable-next-line no-unused-vars
    public errors: Record<string, string>,
    extras: HttpErrorExtras = {},
  ) {
    super(message);
    this.rawMessage = extras.rawMessage;
    this.kind = extras.kind || 'request';
    this.title = extras.title;
    this.problems = extras.problems ?? [];
  }

  /** Every API error passes through here, so nothing raw gets past it. */
  static parse(error: unknown): HttpError {
    if (error && (error as HttpError).isHttpException) {
      return error as HttpError;
    }

    const axiosError = error as AxiosError | undefined;
    if (!axiosError?.isAxiosError) {
      // a bug in our own code, not an answer from the API
      const { message, kind } = translateError({ status: 500 });

      return new HttpError(
        message,
        0,
        {},
        {
          kind,
          rawMessage: asText(axiosError?.message),
        },
      );
    }

    const { response, config, code } = axiosError;
    const data = (
      response?.data && typeof response.data === 'object' ? response.data : {}
    ) as ApiErrorBody;
    const status = response?.status || 0;
    const rawMessage = asText(data.message) || axiosError.message;
    const { message, kind, title } = translateError({
      status,
      rawMessage,
      networkCode: code,
      apiCode: asText(data.code),
      requestId:
        asText(data.requestId) || asText(response?.headers?.['x-request-id']),
      url: config?.url,
      method: config?.method,
    });

    return new HttpError(
      message,
      status,
      translateFieldErrors(data.errors) as Record<string, string>,
      {
        rawMessage,
        kind,
        title,
        problems: Array.isArray(data.problems)
          ? data.problems.filter((code) => typeof code === 'string')
          : [],
      },
    );
  }
}
