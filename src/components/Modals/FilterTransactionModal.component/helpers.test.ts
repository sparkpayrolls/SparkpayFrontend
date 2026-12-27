import moment from 'moment';
import * as helpers from './helpers';

const pick = (value: unknown, shown: string | string[]) => {
  const setValues = jest.fn();
  const { getFormContext } = helpers.useLogic({});
  const context = getFormContext({ values: {}, setValues } as never);
  context.getDatePickerChangeHandler()(value, shown);
  return setValues.mock.calls[0][0].createdAt;
};

it('sends days the server can read, not the words in the box', () => {
  const day = moment('2026-12-28');
  const words = 'December 28, 2026';
  expect(pick(day, words)).toEqual(['2026-12-28']);
  expect(pick([day, day], [words, words])).toEqual([
    '2026-12-28',
    '2026-12-28',
  ]);
  expect(pick(null, '')).toEqual(['']);
});
