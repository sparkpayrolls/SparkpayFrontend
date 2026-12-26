import { HrFigures } from '../HrPage/hr-page.component';
import { TicketFigures as Figures } from 'src/api/types';
import { responseTimeLabel } from './ask-hr.helpers';

/** The queue in numbers. They count only what this administrator may see. */
export const TicketFigures = ({ figures }: { figures: Figures }) => {
  const { open, overdue, last30Days } = figures;

  return (
    <HrFigures
      items={[
        { label: 'Open', value: open },
        { label: 'Past the reply target', value: overdue },
        {
          label: 'Usual first reply, last 30 days',
          value: responseTimeLabel(last30Days.medianFirstResponseHours),
        },
        {
          label: 'Found it helpful, last 30 days',
          value: last30Days.rated
            ? `${last30Days.helpful} of ${last30Days.rated}`
            : 'No ratings yet',
        },
      ]}
    />
  );
};
