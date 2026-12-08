import { PAYSTACK_INLINE_URL, paystackInlineUrl } from './paystack-inline-url';

describe('paystackInlineUrl', () => {
  it('loads the real Paystack script when no override is set', () => {
    expect(paystackInlineUrl(undefined)).toBe(PAYSTACK_INLINE_URL);
    expect(paystackInlineUrl('')).toBe(PAYSTACK_INLINE_URL);
  });

  it.each([
    'http://localhost:4010/paystack/inline.js',
    'http://127.0.0.1:4010/paystack/inline.js',
    'http://localhost/paystack/inline.js',
  ])('uses a local override: %s', (override) => {
    expect(paystackInlineUrl(override)).toBe(override);
  });

  it.each([
    'https://evil.example.com/inline.js',
    'http://evil.example.com/inline.js',
    'http://localhost.evil.example.com/inline.js',
    'http://127.0.0.1.evil.example.com/inline.js',
    'http://localhost@evil.example.com/inline.js',
    'https://localhost:4010/paystack/inline.js',
    'javascript:alert(1)',
    'localhost:4010/inline.js',
    'not a url',
  ])(
    'ignores a non-local override and loads the real script: %s',
    (override) => {
      expect(paystackInlineUrl(override)).toBe(PAYSTACK_INLINE_URL);
    },
  );
});
