export const SUPPORT_EMAIL = 'support@sparkpayhq.com';

type ContactMessage = { name: string; size: string; message: string };

/** No server receives contact messages, so the visitor's own email app sends it. */
export const contactMailto = ({ name, size, message }: ContactMessage) => {
  const subject = encodeURIComponent(`Question about SparkPay from ${name}`);
  const body = encodeURIComponent(
    `${message}\n\n${name}\nCompany size: ${size}`,
  );

  return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
};
