import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useHub } from '../context/HubContext.jsx';
import { Button } from './ui.jsx';

export default function SyncNowButton({ app, size = 'sm', showLabel = false, className = '', variant = 'ghost', actionRef }) {
  const { syncNow, canSyncApplication } = useHub();
  const [busy, setBusy] = useState(false);
  const canSync = canSyncApplication(app.id);

  const run = useCallback(async () => {
    if (busy || !canSync) return;
    setBusy(true);
    try {
      await syncNow(app.id);
    } finally {
      setBusy(false);
    }
  }, [app.id, busy, canSync, syncNow]);

  useEffect(() => {
    if (!actionRef) return undefined;
    actionRef.current = run;
    return () => { if (actionRef.current === run) actionRef.current = null; };
  }, [actionRef, run]);

  const title = canSync
    ? 'Queue a manual synchronization run'
    : 'No active synchronization is configured, or synchronization is disabled';

  return (
    <Button size={size} variant={variant} loading={busy} icon={RefreshCw} disabled={busy || !canSync} title={title} aria-label={`Sync now for ${app.name}`} onClick={run}
      className={className}>
      {showLabel ? (busy ? 'Syncing...' : 'Sync now') : null}
    </Button>
  );
}
