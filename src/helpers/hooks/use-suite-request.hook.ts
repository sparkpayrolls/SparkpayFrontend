import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { HrSuiteRequest } from 'src/api/types';

/**
 * What the company asked SparkPay for. Shared by the whole company: once one
 * person has asked, everyone sees when. `request` is undefined until we know.
 */
export const useSuiteRequest = () => {
  const [request, setRequest] = useState<HrSuiteRequest>();
  const [failure, setFailure] = useState<unknown>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let current = true;
    $api.hrModules
      .getSuiteRequest()
      .then((found) => current && setRequest(found))
      // they can still ask: asking twice changes nothing
      .catch(
        () => current && setRequest({ requestedAt: null, features: [] }),
      );

    return () => {
      current = false;
    };
  }, []);

  /** True when it was sent. */
  const ask = async (chosen?: { features?: string[]; note?: string }) => {
    setFailure(null);
    setAsking(true);
    try {
      setRequest(await $api.hrModules.requestSuite(chosen));

      return true;
    } catch (error) {
      setFailure(error);

      return false;
    } finally {
      setAsking(false);
    }
  };

  return {
    request,
    failure,
    asking,
    ask,
    /** The server can only be asked for everything at once. */
    isAllOrNothing: !!request && !request.features,
    isAskedFor: (key: string) => !!request?.features?.includes(key),
  };
};

export type SuiteRequest = ReturnType<typeof useSuiteRequest>;
