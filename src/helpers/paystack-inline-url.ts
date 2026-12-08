export const PAYSTACK_INLINE_URL = 'https://js.paystack.co/v1/inline.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

/**
 * The Paystack checkout script to load. A NEXT_PUBLIC_PAYSTACK_INLINE_URL
 * override (the local dummy Paystack server) is used only when it is an
 * http:// URL on localhost or 127.0.0.1; anything else loads Paystack's real
 * script, so a stray value in a deployed build cannot swap the checkout.
 */
export const paystackInlineUrl = (override?: string): string => {
  if (!override) {
    return PAYSTACK_INLINE_URL;
  }

  try {
    const url = new URL(override);
    if (url.protocol === 'http:' && LOCAL_HOSTS.includes(url.hostname)) {
      return override;
    }
  } catch {
    // not a URL: fall through to the real script
  }

  return PAYSTACK_INLINE_URL;
};
