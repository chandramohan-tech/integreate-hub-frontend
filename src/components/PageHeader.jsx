import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export default function PageHeader({ title, description, crumbs = [], actions, titleAdornment, titleExtra }) {
  useEffect(() => { document.title = `${title} · AMINOID Integration Hub`; }, [title]);
  return (
    <div className="mb-6 flex flex-col gap-4 pt-1 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="mb-1.5 flex flex-wrap items-center gap-1 text-xs text-slate-500">
          <Link to="/dashboard" className="hover:text-blue-600">Dashboard</Link>
          {crumbs.map((c) => (
            <span key={c.label} className="flex items-center gap-1">
              <ChevronRight size={12} />
              {c.to ? <Link to={c.to} className="hover:text-blue-600">{c.label}</Link> : <span className="text-slate-700">{c.label}</span>}
            </span>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          {titleAdornment}
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {titleExtra}
        </div>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
