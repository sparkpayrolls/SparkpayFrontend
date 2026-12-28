import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { HrFacts } from '../HrPage/hr-page.component';
import { loanMoney } from './staff-loan.helpers';

/** The loan, SparkPay's fee, and what leaves the wallet. */
export const LoanWalletCost = ({
  principalKobo,
  feeKobo,
}: {
  principalKobo: number;
  feeKobo: number;
}) => (
  <HrFacts
    items={[
      { label: 'Loan', value: loanMoney(principalKobo) },
      { label: 'Transfer fee', value: feeKobo > 0 && loanMoney(feeKobo) },
      {
        label: 'Total from your SparkPay wallet',
        value: loanMoney(principalKobo + feeKobo),
      },
    ]}
  />
);

/** Says on a new loan that the money will come from the wallet. */
export const LoanWalletNotice = ({
  principalKobo,
}: {
  principalKobo: number | null;
}) => {
  const [feeKobo, setFeeKobo] = useState<number | null>(null);

  useEffect(() => {
    let current = true;
    $api.staffLoan
      .walletFee()
      .then((fee) => current && setFeeKobo(fee))
      // the loan page says it as well, so the form still works without this
      .catch(() => undefined);

    return () => {
      current = false;
    };
  }, []);

  if (feeKobo === null) return null;

  return (
    <>
      <p>
        Once both sides sign, the money goes from your SparkPay wallet to the
        employee.
        {feeKobo > 0 &&
          ` Your company pays a ${loanMoney(feeKobo)} transfer fee.`}
      </p>
      {!!principalKobo && (
        <LoanWalletCost principalKobo={principalKobo} feeKobo={feeKobo} />
      )}
    </>
  );
};
