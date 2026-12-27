import { useEffect, useMemo, useState } from 'react';
import { Formik, FormikProps } from 'formik';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { DirectDebitAuthorization, DirectDebitBank } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import {
  directDebitSetupValidationSchema,
  withoutSpaces,
} from 'src/helpers/validation';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { InputV2 } from '../Input/Input.component';
import { SelectInput } from '../Input/seletct-input';
import { Button } from '../Button/Button.component';

type SetupValues = {
  bankId: string;
  accountNumber: string;
};

const statusLabel: Record<DirectDebitAuthorization['status'], string> = {
  pending: 'Waiting for bank activation',
  active: 'Active',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
  expired: 'Expired',
  failed: 'Failed',
};

const reusableStatuses: DirectDebitAuthorization['status'][] = [
  'pending',
  'active',
  'suspended',
];

type DirectDebitFundingPanelProps = {
  onFunded?: () => void;
};

export const DirectDebitFundingPanel = ({
  onFunded,
}: DirectDebitFundingPanelProps) => {
  const administrator = useAppSelector((state) => state.administrator);
  const company = administrator?.company as {
    accountNumber?: string;
    bank?: string;
  };
  const canManualDebit =
    Boolean(administrator?.isRoot) ||
    Util.canActivate([['Company', 'write']], administrator) ||
    Util.canActivate([['Administrator', 'write']], administrator);

  const [banks, setBanks] = useState<DirectDebitBank[]>([]);
  const [authorizations, setAuthorizations] = useState<
    DirectDebitAuthorization[]
  >([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [settingUp, setSettingUp] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const selected = useMemo(
    () => authorizations.find((item) => item.id === selectedId) || null,
    [authorizations, selectedId],
  );
  const hasReusableAuthorization = authorizations.some((item) =>
    reusableStatuses.includes(item.status),
  );

  const pickDefaultAuthorization = (
    nextAuthorizations: DirectDebitAuthorization[],
  ) => {
    return (
      nextAuthorizations.find((item) => item.status === 'active') ||
      nextAuthorizations.find((item) => item.status === 'pending') ||
      nextAuthorizations[0] ||
      null
    );
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [bankList, nextAuthorizations] = await Promise.all([
          $api.payment.getDirectDebitBanks(),
          $api.payment.getDirectDebitAuthorizations(),
        ]);
        const list = nextAuthorizations || [];
        setBanks(bankList || []);
        setAuthorizations(list);
        setSelectedId(pickDefaultAuthorization(list)?.id || '');
        setSettingUp(
          !list.some((item) => reusableStatuses.includes(item.status)),
        );
      } catch (error) {
        notifyError(error, 'Direct debit not loaded');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  const refresh = async () => {
    if (!selected?.id) {
      return;
    }
    setRefreshing(true);
    try {
      const updated = await $api.payment.refreshDirectDebitAuthorization(
        selected.id,
      );
      setAuthorizations((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(
        updated.status === 'active'
          ? 'Direct debit is active'
          : 'Direct debit status updated',
      );
    } catch (error) {
      notifyError(error, 'Direct debit status not refreshed');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <p className="employee-onboard__subtext">Loading direct debit...</p>;
  }

  return (
    <div className="direct-debit-funding">
      {authorizations.length > 0 && (
        <div className="direct-debit-funding__accounts">
          <p className="direct-debit-funding__label">Saved accounts</p>
          {authorizations.map((authorization) => (
            <button
              key={authorization.id}
              type="button"
              className={`direct-debit-funding__account${
                authorization.id === selectedId
                  ? ' direct-debit-funding__account--selected'
                  : ''
              }`}
              onClick={() => {
                setSelectedId(authorization.id);
                setSettingUp(false);
              }}
            >
              <span>
                {authorization.accountName || 'Pending name'}{' '}
                {Util.formatAccountNumber(authorization.accountNumber)}
              </span>
              <span>{statusLabel[authorization.status]}</span>
            </button>
          ))}
        </div>
      )}

      {selected && !settingUp && (
        <div className="direct-debit-status">
          <p>
            Status: <strong>{statusLabel[selected.status]}</strong>
          </p>
          <p>
            Account: {selected.accountName || 'Pending name'}{' '}
            {Util.formatAccountNumber(selected.accountNumber)}
          </p>
          {selected.status === 'pending' && (
            <p className="employee-onboard__subtext">
              {selected.activationInstruction ||
                'Complete the ₦50 bank activation, then refresh this status.'}
            </p>
          )}
          {selected.status !== 'active' && (
            <Button
              type="button"
              label="Refresh status"
              primary
              showSpinner={refreshing}
              disabled={refreshing}
              onClick={refresh}
            />
          )}
        </div>
      )}

      {selected?.status === 'active' && !settingUp && canManualDebit && (
        <Formik
          initialValues={{ amount: '' }}
          onSubmit={async (values, helpers) => {
            const amount = Number(values.amount);
            if (!amount || amount < 100) {
              toast.error('amount must be at least ₦ 100');
              helpers.setSubmitting(false);
              return;
            }
            try {
              await $api.payment.debitDirectDebitAuthorization(selected.id, {
                amount,
              });
              toast.success('Wallet funding started');
              helpers.resetForm();
              onFunded?.();
            } catch (error) {
              notifyError(error, 'Wallet not funded');
            } finally {
              helpers.setSubmitting(false);
            }
          }}
        >
          {(props) => (
            <form
              onSubmit={props.handleSubmit}
              className="single-employee-upload-form"
            >
              <p className="employee-onboard__subtext">
                Pull funds into the wallet now. Amounts above ₦10,000,000 are
                collected in successive debits.
              </p>
              <InputV2
                type="number"
                label="Amount"
                placeholder="Amount (NGN)"
                name="amount"
                value={props.values.amount}
                onChange={props.handleChange}
                onBlur={props.handleBlur}
              />
              <div className="form__submit-button">
                <Button
                  type="submit"
                  label="Fund wallet"
                  className="form__submit-button form__submit-button--full-width"
                  primary
                  showSpinner={props.isSubmitting}
                  disabled={props.isSubmitting || !props.values.amount}
                />
              </div>
            </form>
          )}
        </Formik>
      )}

      {selected?.status === 'active' && !settingUp && !canManualDebit && (
        <p className="employee-onboard__subtext">
          Direct debit is active. Payroll can pull from this account when the
          wallet is short.
        </p>
      )}

      {(settingUp || !hasReusableAuthorization) && (
        <Formik<SetupValues>
          initialValues={{
            bankId: company?.bank || '',
            accountNumber: company?.accountNumber || '',
          }}
          validationSchema={directDebitSetupValidationSchema}
          onSubmit={async (values, helpers) => {
            try {
              const created = await $api.payment.createDirectDebitAuthorization(
                {
                  bankId: values.bankId,
                  accountNumber: withoutSpaces(values.accountNumber),
                },
              );
              setAuthorizations((current) => [created, ...current]);
              setSelectedId(created.id);
              setSettingUp(false);
              toast.success('Direct debit setup started');
            } catch (error) {
              notifyError(error, 'Direct debit not set up');
            } finally {
              helpers.setSubmitting(false);
            }
          }}
        >
          {(props: FormikProps<SetupValues>) => (
            <form
              onSubmit={props.handleSubmit}
              className="single-employee-upload-form"
              autoComplete="off"
            >
              <p className="employee-onboard__subtext">
                Authorize SparkPay to pull payroll shortfalls from this company
                account. After you submit, your bank will ask for a ₦50
                activation payment.
              </p>
              <div className="single-employee-upload-form__section">
                <SelectInput
                  label="Bank Name"
                  name="bankId"
                  placeholder="Select Bank Name"
                  onBlur={props.handleBlur}
                  onChange={props.handleChange}
                  value={props.values.bankId}
                  error={props.touched.bankId && props.errors.bankId}
                  options={banks}
                  showSearch="Enter bank name"
                />
              </div>
              <div className="single-employee-upload-form__section">
                <InputV2
                  type="tel"
                  label="Account Number"
                  placeholder="Enter Account Number"
                  name="accountNumber"
                  value={props.values.accountNumber}
                  onChange={props.handleChange}
                  onBlur={props.handleBlur}
                  error={
                    props.touched.accountNumber && props.errors.accountNumber
                  }
                />
              </div>
              <div className="form__submit-button">
                <Button
                  type="submit"
                  label={
                    authorizations.length
                      ? 'Set up another account'
                      : 'Set up Direct Debit'
                  }
                  className="form__submit-button form__submit-button--full-width"
                  primary
                  showSpinner={props.isSubmitting}
                  disabled={props.isSubmitting}
                />
              </div>
              {hasReusableAuthorization && (
                <button
                  type="button"
                  className="direct-debit-funding__text-button"
                  onClick={() => setSettingUp(false)}
                >
                  Cancel
                </button>
              )}
            </form>
          )}
        </Formik>
      )}

      {!settingUp && hasReusableAuthorization && (
        <button
          type="button"
          className="direct-debit-funding__text-button"
          onClick={() => setSettingUp(true)}
        >
          Set up another account
        </button>
      )}
    </div>
  );
};
