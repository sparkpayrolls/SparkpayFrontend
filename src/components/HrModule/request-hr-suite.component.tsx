import { HttpError } from 'src/api/repo/http.error';
import { HrModuleKey } from 'src/api/types';
import { releasedHrFeatures } from 'src/helpers/hr-modules';
import {
  SuiteRequest,
  useSuiteRequest,
} from 'src/helpers/hooks/use-suite-request.hook';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '../Button/Button.component';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { FormError } from '../Shared/form-error.component';

export const PRICE_PROMISE =
  'Asking is free. We will tell you the price before you are charged. Bills can be taken from your SparkPay wallet.';

/** Why the request did not go. Something was switched on since: says that. */
export const AskFailure = ({ error }: { error: unknown }) => {
  const reason = error ? HttpError.parse(error).errors?.features : undefined;

  return reason ? (
    <p role="alert" className="text__danger">
      {reason}
    </p>
  ) : (
    <FormError error={error} title="Request not sent" />
  );
};

/** The whole HR Suite at once, for a server that cannot be asked for less. */
export const RequestWholeSuite = ({
  suite: { request, failure, asking, ask },
}: {
  suite: SuiteRequest;
}) =>
  request?.requestedAt ? (
    <p className="hr-suite__asked" role="status">
      You asked for access on {formatDay(request.requestedAt)}. We will email
      the person who asked when it is on.
    </p>
  ) : (
    <div className="hr-suite__ask">
      <Button
        label="Request access"
        primary
        showSpinner={asking}
        disabled={asking}
        onClick={() => ask()}
      />
      <AskFailure error={failure} />
    </div>
  );

/** Asks SparkPay to switch on one feature, from the page it would open. */
export const RequestHrFeature = ({ feature }: { feature: HrModuleKey }) => {
  const suite = useSuiteRequest();
  const { request, failure, asking, ask, isAllOrNothing, isAskedFor } = suite;
  const info = releasedHrFeatures().find(({ key }) => key === feature);

  // nothing until we know, so the button never turns into something else
  if (!request) return null;
  if (isAllOrNothing) return <RequestWholeSuite suite={suite} />;

  if (isAskedFor(feature)) {
    return (
      <p className="hr-suite__asked" role="status">
        Asked for on {formatDay(request.requestedAt)}. We will email the person
        who asked when we have looked at it.
      </p>
    );
  }

  return (
    <div className="hr-suite__ask">
      {info && info.modules.length > 1 && (
        <p className="hr-suite__asked">
          {info.title} come together, so this asks for both.
        </p>
      )}
      <Button
        label="Request access"
        primary
        showSpinner={asking}
        disabled={asking}
        onClick={() => ask({ features: [feature] })}
      />
      <p className="hr-suite__state">{PRICE_PROMISE}</p>
      <AskFailure error={failure} />
    </div>
  );
};

/** For people who may ask. Anyone else is told who can. */
export const RequestAccess = ({ feature }: { feature: HrModuleKey }) => {
  const administrator = useAppSelector((state) => state.administrator);

  return Util.canActivate([['Employee', 'read']], administrator) ? (
    <RequestHrFeature feature={feature} />
  ) : (
    <p className="hr-suite__asked">
      An administrator who can see employees can ask for it.
    </p>
  );
};
