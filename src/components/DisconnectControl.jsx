import { useEffect, useRef, useState } from 'react';
import { Plug, Unplug } from 'lucide-react';
import { useHub } from '../context/HubContext.jsx';
import { Button, Modal } from './ui.jsx';

function DisconnectDialog({ app, onClose, onConfirm }) {
  const { failed } = useHub();
  const [understood, setUnderstood] = useState(false);
  const [loading, setLoading] = useState(false);
  const cancelRef = useRef(null);
  const timerRef = useRef(null);
  const pendingCount = failed.filter((event) => event.source === app.source).length;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const close = () => {
    clearTimeout(timerRef.current);
    setLoading(false);
    onClose();
  };

  const confirm = () => {
    if (!understood || loading) return;
    setLoading(true);
    timerRef.current = setTimeout(() => {
      onConfirm();
      onClose();
    }, 600);
  };

  return (
    <Modal
      title={`Disconnect ${app.name}?`}
      onClose={close}
      initialFocusRef={cancelRef}
      footer={(
        <>
          <Button ref={cancelRef} onClick={close}>Cancel</Button>
          <Button variant="danger" disabled={!understood || loading} onClick={confirm}>
            {loading ? 'Disconnecting...' : 'Disconnect'}
          </Button>
        </>
      )}
    >
      <p className="text-sm text-slate-600">Disconnecting this application will:</p>
      <ul className="mt-3 space-y-2 text-sm text-slate-600">
        <li>• Stop webhooks for {app.name}</li>
        <li>• Stop receiving events from {app.name}</li>
        <li>• Keep {pendingCount} pending event{pendingCount === 1 ? '' : 's'} for retry</li>
      </ul>
      <label className="mt-4 flex items-center gap-2 text-sm font-medium text-ink">
        <input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
        I understand
      </label>
    </Modal>
  );
}

export default function DisconnectControl({ app, size = 'sm', actionRef, className = '' }) {
  const { disconnectApp, reconnectApp, toast } = useHub();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const timerRef = useRef(null);
  const connected = app.connection === 'connected';
  const readOnly = app.readOnly;

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const confirmDisconnect = async () => {
    try {
      await disconnectApp(app.id);
      toast(`${app.name} disconnected`, 'info');
    } catch (error) {
      toast(error.message, 'error');
    }
  };

  const reconnect = async () => {
    if (readOnly) return;
    setReconnecting(true);
    try {
      await reconnectApp(app.id);
      toast(`${app.name} reconnected`, 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setReconnecting(false);
    }
  };

  const triggerAction = readOnly ? () => {} : connected ? () => setDialogOpen(true) : reconnect;
  useEffect(() => {
    if (!actionRef) return undefined;
    actionRef.current = triggerAction;
    return () => { if (actionRef.current === triggerAction) actionRef.current = null; };
  }, [actionRef, triggerAction]);

  return (
    <>
      {connected ? (
        <Button size={size} variant="danger" icon={Unplug} disabled={readOnly} title={readOnly ? 'Disconnect is unavailable in read-only mode' : undefined} onClick={() => setDialogOpen(true)} className={className}>Disconnect</Button>
      ) : (
        <Button size={size} variant="primary" loading={reconnecting} icon={Plug} disabled={reconnecting || readOnly} title={readOnly ? 'Reconnect is unavailable in read-only mode' : undefined} onClick={reconnect} className={className}>
          {reconnecting ? 'Reconnecting...' : 'Reconnect'}
        </Button>
      )}
      {dialogOpen && <DisconnectDialog app={app} onClose={() => setDialogOpen(false)} onConfirm={confirmDisconnect} />}
    </>
  );
}
