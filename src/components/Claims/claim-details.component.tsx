import { useCallback, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { EmployeeClaimDetails } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import { openInNewTab } from '../HrDocument/hr-document.helpers';
import { FormError } from '../Shared/form-error.component';
import {
  claimDay,
  claimDays,
  claimRateLabel,
  flagLabel,
  naira,
  payLabel,
  quantityLabel,
} from './claim.helpers';

const isDuplicate = (flag: string) => flag.startsWith('duplicate');

/** One claim: how the amount was worked out, and what to look at (M03-04). */
export const ClaimDetails = ({ claimId }: { claimId: string }) => {
  const [claim, setClaim] = useState<EmployeeClaimDetails | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [error, setError] = useState<unknown>(null);
  const [opening, setOpening] = useState(false);

  const load = useCallback(async () => {
    setFailure(null);
    try {
      setClaim(await $api.claims.getClaim(claimId));
    } catch (thrown) {
      setFailure(thrown);
    }
  }, [claimId]);

  useEffect(() => {
    load();
  }, [load]);

  const openReceipt = async (fileId: string) => {
    setError(null);
    setOpening(true);
    try {
      await openInNewTab(() => $api.claims.getReceiptLink(fileId));
    } catch (thrown) {
      setError(thrown);
    } finally {
      setOpening(false);
    }
  };

  if (!claim) {
    return (
      <div>
        <FormError error={failure} title="Claim not loaded" />
        {failure ? (
          <Button label="Try again" onClick={load} />
        ) : (
          <p role="status">Loading the claim</p>
        )}
      </div>
    );
  }
  const { basis, file } = claim;

  return (
    <section aria-label="Claim" className="claim-details">
      <div>
        <p>{claim.name}</p>
        <p className="claim-details__amount">{naira(claim.amountKobo)}</p>
        <p>
          {[claimRateLabel(claim), claim.taxable ? 'Taxable' : 'Not taxable']
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {claim.pay && (
        <p>
          {payLabel(claim.pay)}
          {claim.pay.state === 'waiting' &&
            '. It goes on the next payroll while the employee is active.'}
        </p>
      )}
      {claim.flags.length > 0 && (
        <div className="hr-notice is-problem">
          <div>
            <p>Look at this before you decide</p>
            <ul className="claim-details__flags">
              {claim.flags.map((flag) => (
                <li key={flag}>{flagLabel(flag, claim)}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <ul className="claims-list" aria-label="Days">
        {claim.lines.map((line) => (
          <li key={line.date}>
            <span>
              {claimDay(line.date)}
              <span className="onboarding-table__note">
                {[basis && quantityLabel(basis, line.quantity), line.holiday]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </span>
            <span>{naira(line.amountKobo)}</span>
          </li>
        ))}
      </ul>
      {claim.flags.some(isDuplicate) && claim.duplicates.length > 0 && (
        <div>
          <h3>Claims it looks like</h3>
          <ul className="claims-list" aria-label="Claims it looks like">
            {claim.duplicates.map((other) => (
              <li key={other.id}>
                <span>
                  {personName(other.employee)}, {other.name}
                  <span className="onboarding-table__note">
                    {claimDays(other)}
                  </span>
                </span>
                <span>{naira(other.amountKobo)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {claim.note && <p>&ldquo;{claim.note}&rdquo;</p>}
      {claim.sentBy && (
        <p>Sent by {personName(claim.sentBy)}, their line manager.</p>
      )}
      {claim.declared && (
        <p>
          There is no receipt. The employee confirmed that they spent this for
          work.
        </p>
      )}
      {file && (
        <Button
          label={`Open ${file.filename}`}
          disabled={opening}
          onClick={() => openReceipt(file.id)}
        />
      )}
      <FormError error={error} title="Receipt not opened" />
    </section>
  );
};
