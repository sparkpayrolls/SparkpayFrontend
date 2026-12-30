import {
  ERROR_TEXT,
  isApprovalRefusal,
  translateError,
  translateFieldErrors,
} from './translate-error';

const say = (details: Parameters<typeof translateError>[0]) =>
  translateError(details).message;

describe('translateError: the standard', () => {
  it('provider refused the details', () => {
    expect(
      say({
        status: 400,
        rawMessage: 'Request failed with status code 400',
        url: '/payments/generate-dva',
        method: 'post',
      }),
    ).toBe(ERROR_TEXT.bankDetails);
  });

  it('provider is down', () => {
    expect(
      say({ status: 503, url: '/payments/generate-dva', method: 'post' }),
    ).toBe(ERROR_TEXT.bankingPartnerDown);
  });

  it('no internet', () => {
    expect(translateError({ status: 0, networkCode: 'ERR_NETWORK' })).toEqual({
      kind: 'offline',
      message: ERROR_TEXT.offline,
    });
  });

  it.each([
    { status: 0, networkCode: 'ECONNABORTED' },
    { status: 0, networkCode: 'ETIMEDOUT' },
    { status: 408 },
    { status: 504 },
  ])('slow connection: %j', (details) => {
    expect(say(details)).toBe(ERROR_TEXT.timeout);
  });

  it('session ended takes over the title', () => {
    expect(translateError({ status: 401, rawMessage: 'Unauthorized' })).toEqual(
      {
        kind: 'session',
        title: 'Please log in again',
        message: 'Your session has ended.',
      },
    );
  });

  it('no access', () => {
    expect(say({ status: 403, rawMessage: 'Forbidden resource' })).toBe(
      ERROR_TEXT.access,
    );
  });

  it('says why this admin may not decide an approval', () => {
    const url = '/hr/approvals/6b2fb9c33cdaaf0833565284/approve';
    const rawMessage =
      'someone else must decide this step: you decided an earlier one';

    expect(say({ status: 403, rawMessage, url, method: 'post' })).toBe(
      'You decided an earlier step of this request. Another admin has to decide this one.',
    );
    expect(isApprovalRefusal(url, rawMessage)).toBe(true);
    // losing access altogether is still that
    expect(isApprovalRefusal(url, 'Forbidden resource')).toBe(false);
    expect(isApprovalRefusal('/payrolls', rawMessage)).toBe(false);
  });

  it('says when a leave step is not yours yet, or was already decided (M04-13)', () => {
    const url = '/hr/approvals/6b2fb9c33cdaaf0833565284/reject';
    expect(
      say({
        status: 403,
        rawMessage: 'this request is not waiting for you',
        url,
        method: 'post',
      }),
    ).toBe(
      'This request is not waiting for you yet. An earlier step has to be decided first.',
    );
    expect(
      say({
        status: 409,
        rawMessage: 'this request has already been decided',
        url,
        method: 'post',
      }),
    ).toBe(
      'Someone has already decided this request. Refresh the page to see what was decided.',
    );
    // a loan keeps its own words
    expect(
      say({
        status: 409,
        rawMessage: 'this request has already been decided',
        url: '/hr/staff-loans/1/approve',
        method: 'post',
      }),
    ).toBe(
      'This loan has changed since you opened it. Refresh the page and try again.',
    );
    expect(
      say({
        status: 404,
        rawMessage: 'administrator not found',
        url: '/hr/leave/approval-settings',
        method: 'put',
      }),
    ).toBe(
      'That administrator is no longer in your organisation. Choose another one.',
    );
  });

  it('too many tries, without the joke', () => {
    expect(
      say({ status: 429, rawMessage: 'Pipe down tiger, too many requests.' }),
    ).toBe(ERROR_TEXT.throttled);
  });

  it('our fault, with a reference when there is one', () => {
    expect(say({ status: 500, rawMessage: 'E11000 duplicate key' })).toBe(
      ERROR_TEXT.server,
    );
    expect(say({ status: 500, requestId: 'req-8f2a' })).toBe(
      `${ERROR_TEXT.server} Reference req-8f2a.`,
    );
    expect(say({ status: 500, requestId: '<b>not an id</b>' })).toBe(
      ERROR_TEXT.server,
    );
  });
});

describe('translateError: never raw', () => {
  it.each([
    'Request failed with status code 400',
    'Cast to ObjectId failed for value "x" (type string) at path "_id"',
    'Kora says: customer kyc rejected',
    'TypeError: cannot read properties of undefined',
    '<html><body>Bad request</body></html>',
    '',
  ])('replaces text it does not know: %s', (rawMessage) => {
    expect(say({ status: 400, rawMessage })).toBe(ERROR_TEXT.request);
  });

  it('rewords messages it knows', () => {
    expect(say({ status: 400, rawMessage: 'insufficient wallet balance' })).toBe(
      'Your wallet balance is too low. Fund your wallet and try again.',
    );
    expect(
      say({ status: 400, rawMessage: 'cannot pause a completed payroll' }),
    ).toBe(
      'This payroll has changed since you opened it. Refresh the page and try again.',
    );
    expect(
      say({
        status: 400,
        rawMessage: 'accountNumber already in use by another organization',
      }),
    ).toBe('This account number is already used by another organisation.');
  });

  it.each([
    [
      'Someone is answering this request right now. Try again in a minute.',
      /answering your request right now/,
    ],
    ['Claims and Leave are already switched on for you.', /Refresh the page/],
  ])('says why HR features could not be asked for: %s', (rawMessage, words) => {
    expect(say({ status: 409, rawMessage })).toMatch(words);
  });

  it('gives a 404 and a 422 their own words', () => {
    // the API answers 400 here, not 404
    expect(say({ status: 400, rawMessage: 'payroll not found' })).toBe(
      'We could not find this payroll. It may have been deleted.',
    );
    expect(say({ status: 404, rawMessage: 'role not found' })).toBe(
      ERROR_TEXT.notFound,
    );
    expect(say({ status: 422, rawMessage: 'Validation Error' })).toBe(
      ERROR_TEXT.validation,
    );
  });
});

describe('translateError: log in', () => {
  it.each([400, 401, 403, 404, 422])(
    'says the same thing for %s, so it never reveals an account',
    (status) => {
      expect(
        translateError({
          status,
          rawMessage: 'user not found',
          url: '/auth/login',
          method: 'post',
        }),
      ).toEqual({ kind: 'request', message: ERROR_TEXT.login });
    },
  );

  it('does not reveal an account from the reset page', () => {
    expect(
      say({
        status: 404,
        rawMessage: 'user not found',
        url: '/auth/forgot-password',
        method: 'post',
      }),
    ).toBe(ERROR_TEXT.forgotPassword);
  });
});

describe('translateError: money', () => {
  const approve = { url: '/payrolls/64aa/approve-or-reject', method: 'put' };

  it.each([
    { status: 0, networkCode: 'ERR_NETWORK' },
    { status: 0, networkCode: 'ECONNABORTED' },
    { status: 500 },
    { status: 502 },
    { status: 504 },
  ])('never says failed or try again when unclear: %j', (details) => {
    const result = translateError({ ...details, ...approve });
    expect(result.kind).toBe('pending-money');
    expect(result.title).toBe('We are checking this');
    expect(result.message).not.toMatch(/failed|try again/i);
  });

  it('covers creating and resuming a payroll, with a full URL too', () => {
    expect(
      translateError({
        status: 0,
        url: 'https://api.example.com/payrolls?x=1',
        method: 'POST',
      }).kind,
    ).toBe('pending-money');
    expect(
      translateError({ status: 0, url: '/payrolls/1/resume', method: 'put' })
        .kind,
    ).toBe('pending-money');
  });

  it('treats a clear refusal, a read and a preview as normal errors', () => {
    expect(
      say({ ...approve, status: 400, rawMessage: 'insufficient wallet balance' }),
    ).toMatch(/wallet balance is too low/);
    expect(translateError({ status: 0, url: '/payrolls', method: 'get' }).kind)
      .toBe('offline');
    expect(
      translateError({ status: 0, url: '/payrolls/process', method: 'post' })
        .kind,
    ).toBe('offline');
  });
});

describe('translateFieldErrors', () => {
  it('rewords each field and keeps nested shapes', () => {
    expect(
      translateFieldErrors({
        email: 'email must be an email',
        bankId: 'bankId must be a mongodb id',
        mystery: 'payoutMethodMeta.fooBar exploded',
        3: { salary: 'salary must be a number and salary should not be empty' },
      }),
    ).toEqual({
      email: 'Enter a valid email address.',
      bankId: 'Choose an option from the list.',
      mystery: ERROR_TEXT.field,
      3: { salary: 'This is required.' },
    });
  });

  it.each([undefined, null, 'text'])('gives nothing for %s', (value) => {
    expect(translateFieldErrors(value)).toEqual({});
  });
});

describe('creating a wallet account with a BVN', () => {
  const refusal = (rawMessage: string) =>
    say({
      status: 400,
      rawMessage,
      url: 'https://api.example.test/company-wallets/transactions/accounts',
      method: 'post',
    });

  it.each([400, 404, 422])('says the BVN is the problem for a %d', (code) => {
    expect(refusal(`Request failed with status code ${code}`)).toBe(
      ERROR_TEXT.bvn,
    );
  });

  it.each([401, 403])('does not blame the BVN when our key fails: %d', (code) => {
    expect(refusal(`Request failed with status code ${code}`)).toBe(
      ERROR_TEXT.ourSetup,
    );
  });

  it.each([
    'Request failed with status code 502',
    'Request failed with status code 429',
    'Network Error',
    'timeout of 30000ms exceeded',
    'connect ECONNREFUSED 10.0.0.1:443',
    'Wallet account details were not returned by the payment provider',
  ])('says the banking partner is down: %s', (rawMessage) => {
    expect(refusal(rawMessage)).toBe(ERROR_TEXT.bankingPartnerDown);
  });
});

describe('bank codes from the API (E-05)', () => {
  const ENDPOINTS: [string, string][] = [
    ['post', '/company-wallets/transactions/accounts'],
    ['post', '/payments/generate-dva'],
    ['post', '/payments/resolve-account'],
    ['put', '/companies'],
  ];
  // the text the API sends beside the code, which this must not depend on
  const coded = (apiCode: string, [method, url]: [string, string]) =>
    translateError({
      status: 400,
      apiCode,
      rawMessage: 'Words that may change at any time.',
      requestId: '4f8f7f0e-5a55-4a08-8a2c-8a7f0d3f3b11',
      url,
      method,
    });

  it.each(ENDPOINTS)('never blames the details for an outage: %s %s', (...at) => {
    // a provider's 503, 429 or timeout
    const { kind, message } = coded('BANK_PARTNER_UNAVAILABLE', at);
    expect(kind).toBe('server');
    expect(message).toBe(
      `${ERROR_TEXT.bankingPartnerDown} Reference 4f8f7f0e-5a55-4a08-8a2c-8a7f0d3f3b11.`,
    );
  });

  it.each(ENDPOINTS)('says it is our problem when our key fails: %s %s', (...at) => {
    // a provider's 401
    expect(coded('BANK_DETAILS_NOT_CHECKED', at).message).toContain(
      ERROR_TEXT.ourSetup,
    );
  });

  it.each(ENDPOINTS)('stays neutral when the cause is not known: %s %s', (...at) => {
    expect(coded('BANK_ACCOUNT_NOT_CONFIRMED', at).message).toBe(
      ERROR_TEXT.accountNotConfirmed,
    );
  });

  it('names the BVN only when it was refused', () => {
    expect(coded('BANK_DETAILS_REFUSED', ENDPOINTS[0]).message).toBe(
      ERROR_TEXT.bvn,
    );
    expect(coded('BANK_DETAILS_REFUSED', ENDPOINTS[1]).message).toBe(
      ERROR_TEXT.bankDetails,
    );
    expect(coded('BANK_DETAILS_REFUSED', ENDPOINTS[3]).message).toBe(
      ERROR_TEXT.accountDetails,
    );
    expect(coded('BVN_NAME_MISMATCH', ENDPOINTS[0]).message).toBe(
      'The name on the BVN does not match the name on the account.',
    );
  });

  it('still reads the text of an API that sends no code yet', () => {
    expect(
      say({
        status: 400,
        rawMessage: 'Request failed with status code 503',
        url: ENDPOINTS[0][1],
        method: 'post',
      }),
    ).toBe(ERROR_TEXT.bankingPartnerDown);
  });
});

it('uses no HTTP words, codes or em dashes in any wording', () => {
  Object.values(ERROR_TEXT).forEach((text) => {
    expect(text).not.toMatch(/http|status|\b[45]\d\d\b|\u2014|oops/i);
  });
});
