import { TicketFigures as Figures } from 'src/api/types';
import { responseTimeLabel } from './ask-hr.helpers';

/** The queue in numbers. They count only what this administrator may see. */
export const TicketFigures = ({ figures }: { figures: Figures }) => {
  const { open, overdue, last30Days } = figures;
  const items = [
    ['Open requests', open],
    ['Past the reply target', overdue],
    [
      'Usual time to first reply (30 days)',
      responseTimeLabel(last30Days.medianFirstResponseHours),
    ],
    [
      'Found the answer helpful (30 days)',
      last30Days.rated
        ? `${last30Days.helpful} of ${last30Days.rated}`
        : 'No ratings yet',
    ],
  ];

  return (
    <dl className="ask-hr__figures">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};
