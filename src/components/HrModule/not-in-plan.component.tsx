import { HrModuleKey } from 'src/api/types';
import { RequestAccess } from './request-hr-suite.component';

interface NotInPlanProps {
  feature: HrModuleKey;
  title: string;
  description: string;
}

/** Shown in place of a module that is not switched on for them (B-04). */
export const NotInPlan = ({
  feature,
  title,
  description,
}: NotInPlanProps) => (
  <section className="not-in-plan">
    <h1 className="not-in-plan__title">{title}</h1>
    <p className="not-in-plan__text">{description}</p>
    <p className="not-in-plan__text">
      {title} is part of the HR Suite, which is not switched on for you yet.
    </p>
    <RequestAccess feature={feature} />
  </section>
);
