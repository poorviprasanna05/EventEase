export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`rounded-2xl border border-[#F3DCE7] bg-white shadow-card transition-shadow duration-150 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={`border-b border-[#F3DCE7] px-6 py-4 ${className}`}>{children}</div>;
}

export function CardTitle({ children, className = '' }) {
  return <h2 className={`text-lg font-semibold text-[#29212B] ${className}`}>{children}</h2>;
}

export function CardDescription({ children, className = '' }) {
  return <p className={`mt-1 text-sm text-[#716773] ${className}`}>{children}</p>;
}

export function CardContent({ children, className = '' }) {
  return <div className={`px-6 py-5 ${className}`}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div
      className={`border-t border-[#F3DCE7] bg-[#FFF1F5]/70 px-6 py-3.5 rounded-b-2xl ${className}`}
    >
      {children}
    </div>
  );
}
