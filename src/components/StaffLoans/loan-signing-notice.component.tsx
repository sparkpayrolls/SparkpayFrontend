import { useEffect, useState } from 'react';
import { $api } from 'src/api';

/** Says before a loan is made that nobody could sign it. */
export const LoanSigningNotice = ({ isOlder }: { isOlder?: boolean }) => {
  const [canSign, setCanSign] = useState(true);

  useEffect(() => {
    let current = true;
    $api.staffLoan
      .canSign()
      .then((available) => current && setCanSign(available))
      // the loan page says it as well, so the form still works without this
      .catch(() => undefined);

    return () => {
      current = false;
    };
  }, []);

  if (canSign) return null;

  return (
    <div className="hr-notice is-problem" role="status">
      <p>
        Loan agreements cannot be signed for your company yet.{' '}
        {isOlder
          ? 'You can still bring in loans, but nothing is taken from salary until signing is switched on.'
          : 'You can still create a loan, but it cannot be paid out, and nothing is taken from salary, until signing is switched on.'}{' '}
        Ask SparkPay to switch it on.
      </p>
    </div>
  );
};
