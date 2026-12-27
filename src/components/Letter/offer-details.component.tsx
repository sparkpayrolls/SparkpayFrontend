import NiceModal from '@ebay/nice-modal-react';
import { toast } from 'react-toastify';
import { LetterDetails } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { employmentTypeLabel } from '../EmploymentProfile/employment-profile.helpers';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { HrFacts } from '../HrPage/hr-page.component';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { OfferModal } from './offer-modal.component';

type IOfferDetails = {
  letter: LetterDetails;
  canWrite: boolean;
  // eslint-disable-next-line no-unused-vars
  onChange(letter: LetterDetails): void;
};

/** Who a draft offer is for. The new hire is made from this (M07-05). */
export const OfferDetails = ({ letter, canWrite, onChange }: IOfferDetails) => {
  const { offer } = letter;
  if (!offer) return null;

  const change = async () => {
    onChange((await NiceModal.show(OfferModal, { letter })) as LetterDetails);
    toast.success('Candidate saved');
  };

  return (
    <OnboardingCard
      title="Candidate"
      note="We add them as an employee with these details after they sign."
    >
      <HrFacts
        items={[
          { label: 'Name', value: `${offer.firstname} ${offer.lastname}` },
          { label: 'Email', value: offer.email },
          {
            label: 'Monthly salary',
            value: offer.salary.toLocaleString('en-NG', {
              minimumFractionDigits: 2,
            }),
          },
          { label: 'Job title', value: offer.jobTitle },
          { label: 'Department', value: offer.department },
          { label: 'Work location', value: offer.location },
          {
            label: 'Employment type',
            value: employmentTypeLabel(offer.employmentType || null),
          },
          { label: 'Start date', value: formatDay(offer.startDate || null) },
        ]}
      />
      {canWrite && (
        <div className="hr-actions">
          <Button label="Change details" onClick={change} />
        </div>
      )}
    </OnboardingCard>
  );
};
