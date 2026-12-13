import { Children } from 'react';

export default function TouchMultiSelect({ label, value = [], onChange, disabled, children }) {
  const options = Children.toArray(children);

  return (
    <fieldset className="touch-multi" disabled={disabled}>
      <legend>{label}</legend>
      <div className="touch-multi-options">
        {options.length ? options.map(option => {
          const optionValue = option.props.value;
          const checked = value.includes(optionValue);
          return (
            <label key={optionValue} className={checked ? 'is-selected' : undefined}>
              <input type="checkbox" checked={checked} disabled={option.props.disabled}
                onChange={() => onChange(checked ? value.filter(item => item !== optionValue) : [...value, optionValue])} />
              <span>{option.props.children}</span>
            </label>
          );
        }) : <span className="text-muted">No options available</span>}
      </div>
    </fieldset>
  );
}
