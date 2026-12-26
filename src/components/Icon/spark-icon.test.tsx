import { render } from '@testing-library/react';
import { SparkIcon, SparkIconName, sparkIcons } from './spark-icon.component';

const names = Object.keys(sparkIcons) as SparkIconName[];

it('gives every menu item its own drawing', () => {
  const drawings = names.map(
    (name) => render(<SparkIcon name={name} />).container.innerHTML,
  );

  expect(new Set(drawings).size).toBe(names.length);
  drawings.forEach((drawing) => expect(drawing).toContain('<path'));
});
