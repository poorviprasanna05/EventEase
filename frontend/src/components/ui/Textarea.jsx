import { forwardRef } from 'react';

export const Textarea = forwardRef(function Textarea(
  { label, id, error, helperText, rows = 3, className = '', ...props },
  ref
) {
  const textareaId = id || props.name;
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={textareaId} className="mb-1.5 block text-sm font-medium text-[#29212B]">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        className={`block w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#29212B] placeholder:text-[#716773]/70 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-0 ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-200'
            : 'border-[#F3DCE7] focus:border-brand-600 focus:ring-[#F8BBD0]/50'
        } ${className}`}
        {...props}
      />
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
