import { forwardRef } from 'react';

export const Input = forwardRef(function Input(
  { label, id, error, helperText, icon: Icon, className = '', ...props },
  ref
) {
  const inputId = id || props.name;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-[#29212B]">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-500/80"
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          className={`block w-full rounded-xl border bg-white py-2.5 text-sm text-[#29212B] placeholder:text-[#716773]/70 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 ${
            Icon ? 'pl-9 pr-3.5' : 'px-3.5'
          } ${
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
              : 'border-[#F3DCE7] focus:border-brand-600 focus:ring-[#F8BBD0]/50'
          } disabled:bg-[#FFF1F5]/60 disabled:text-[#716773] ${className}`}
          {...props}
        />
      </div>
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
