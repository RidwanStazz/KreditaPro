import React from 'react';
import { formatInputRibuan, parseInputRibuan } from '../../utils/format';

interface CurrencyInputProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  hint?: string;
}

export const CurrencyInput: React.FC<CurrencyInputProps> = ({
  id,
  label,
  value,
  onChange,
  placeholder = '0',
  required = false,
  disabled = false,
  hint,
}) => {
  const displayValue = value > 0 ? formatInputRibuan(String(value)) : '';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = parseInputRibuan(e.target.value);
    onChange(parsed);
  };

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-[#3A3A3C] mb-1.5">
        {label}
        {required && <span className="text-[#D70015] ml-0.5">*</span>}
      </label>
      <div className="relative flex items-center">
        <span className="absolute left-3.5 text-xs font-semibold text-[#8E8E93] select-none pointer-events-none">
          Rp
        </span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          className="w-full pl-9 pr-3.5 py-2.5 text-sm font-mono-tabular ios-input placeholder:text-[#8E8E93] disabled:opacity-60"
        />
      </div>
      {hint && <p className="mt-1 text-xs text-[#636366]">{hint}</p>}
    </div>
  );
};
