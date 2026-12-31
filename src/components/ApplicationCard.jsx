import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { getAppColor, getApplicationStatus } from '../services/applicationService.js';

export default function ApplicationCard({ app }) {
  const colors = getAppColor(app.colorKey);
  const Icon = app.icon;
  const meta = getApplicationStatus(app);
  const style = {
    '--app-card-base': colors.base,
    '--app-card-light': colors.light,
    '--app-card-tint': colors.tint,
    '--app-card-deep': colors.deep,
  };

  return (
    <Link
      to={`/applications/${app.id}`}
      aria-label={`${app.name} details`}
      title={`${app.name} details`}
      className={`glass-card app-summary-card group ${app.connection === 'disconnected' ? 'app-summary-card--disconnected' : ''}`}
      style={style}
    >
      <span className="app-summary-icon" aria-hidden="true">
        <Icon size={22} strokeWidth={1.75} />
      </span>

      <span className="app-summary-content">
        <span className="app-summary-top">
          <span className="app-summary-name" title={app.name}>{app.name}</span>
          <span className={`app-summary-chip app-summary-chip--${meta.tone}`}>
            <span className="app-summary-chip-dot" />
            {meta.label}
          </span>
        </span>

        <span className="app-summary-middle">
          <span className="app-summary-up"><strong>Unavailable</strong> uptime</span>
          <ChevronRight className="app-summary-chevron" size={18} strokeWidth={1.75} aria-hidden="true" />
        </span>

        <span className="app-summary-bottom">
          <span>API: Unavailable <span aria-hidden="true">•</span> DB: Unavailable</span>
          <span>Last sync: Unavailable</span>
        </span>
      </span>
    </Link>
  );
}
