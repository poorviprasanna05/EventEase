import { forwardRef } from 'react';

export const Select = forwardRef(function Select(
  { label, id, error, helperText, options = [], placeholder, className = '', ...props },
  ref
) {
  const selectId = id || props.name;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-[#29212B]">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#29212B] transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
            : 'border-[#F3DCE7] focus:border-brand-600 focus:ring-[#F8BBD0]/50'
        } disabled:bg-[#FFF1F5]/60 disabled:text-[#716773] ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">
          {error}
        </p>
      ) : (
        helperText && <p className="mt-1.5 text-xs text-[#716773]">{helperText}</p>
      )}
    </div>
  );
});
