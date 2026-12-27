import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';

/**
 * Asks SparkPay to switch the HR Suite on. Shared by the whole company: once
 * one person has asked, everyone sees when.
 */
export const RequestHrSuite = () => {
  const [requestedAt, setRequestedAt] = useState<string | null>();
  const [failure, setFailure] = useState<unknown>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let current = true;
    $api.hrModules
      .getSuiteRequest()
      .then((request) => current && setRequestedAt(request.requestedAt))
      // offer the button: asking twice changes nothing
      .catch(() => current && setRequestedAt(null));

    return () => {
      current = false;
    };
  }, []);

  const ask = async () => {
    setFailure(null);
    setAsking(true);
    try {
      setRequestedAt((await $api.hrModules.requestSuite()).requestedAt);
    } catch (error) {
      setFailure(error);
    } finally {
      setAsking(false);
    }
  };

  // nothing until we know, so the button never turns into something else
  if (requestedAt === undefined) return null;

  if (requestedAt) {
    return (
      <p className="hr-suite__asked" role="status">
        You asked for access on {formatDay(requestedAt)}. We will email the
        person who asked when it is on.
      </p>
    );
  }

  return (
    <div className="hr-suite__ask">
      <Button
        label="Request access"
        primary
        showSpinner={asking}
        disabled={asking}
        onClick={ask}
      />
      <FormError error={failure} title="Request not sent" />
    </div>
  );
};
