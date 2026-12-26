type OptionsProps = { options: { value: string; label: string }[] };

export const Options = ({ options }: OptionsProps) => (
  <>
    {options.map(({ value, label }) => (
      <option key={value} value={value}>
        {label}
      </option>
    ))}
  </>
);
