import { stringifyUrl } from 'query-string';

interface NotInPlanProps {
  title: string;
  description: string;
}

/** Shown in place of a module the organisation has not bought (B-04). */
export const NotInPlan = ({ title, description }: NotInPlanProps) => (
  <section className="not-in-plan">
    <h1 className="not-in-plan__title">{title}</h1>
    <p className="not-in-plan__text">{description}</p>
    <p className="not-in-plan__text">
      {title} is not in your plan. Contact us to add it.
    </p>
    <a
      className="button button--medium button--primary"
      href={stringifyUrl({
        url: 'mailto:support@sparkpayhq.com',
        query: { subject: `Add ${title} to our plan` },
      })}
    >
      Contact us
    </a>
  </section>
);
