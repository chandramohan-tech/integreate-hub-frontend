import { cloneElement, forwardRef, Fragment, isValidElement, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { DefaultTooltipContent } from 'recharts';
import { Check, ChevronDown, Copy, LoaderCircle, Search, X } from 'lucide-react';
import { useHub } from '../context/HubContext.jsx';

export function Portal({ children }) {
  return createPortal(children, document.body);
}

export function PortalTooltip({ containerRef, active, payload, coordinate, ...contentProps }) {
  const container = containerRef?.current;
  if (!active || !payload?.length || !coordinate || !container) return null;
  const rect = container.getBoundingClientRect();
  const maxLeft = Math.max(8, window.innerWidth - 288);
  const maxTop = Math.max(8, window.innerHeight - 148);
  const left = Math.min(maxLeft, Math.max(8, rect.left + coordinate.x + 12));
  const top = Math.min(maxTop, Math.max(8, rect.top + coordinate.y + 12));
  return (
    <Portal>
      <div className="portal-tooltip" style={{ left, top }}>
        <DefaultTooltipContent {...contentProps} payload={payload} />
      </div>
    </Portal>
  );
}

export function useClickOutside(ref, handler) {
  useEffect(() => {
    const l = (e) => { if (ref.current && !ref.current.contains(e.target)) handler(); };
    document.addEventListener('mousedown', l);
    document.addEventListener('touchstart', l);
    return () => { document.removeEventListener('mousedown', l); document.removeEventListener('touchstart', l); };
  }, [ref, handler]);
}

export function Card({ className = '', children, ...p }) {
  return <section className={`card ${className}`} {...p}>{children}</section>;
}

export function CardHeader({ icon: Icon, iconClass = 'text-brand', title, subtitle, right }) {
  return (
    <div className="flex items-center justify-between gap-2.5 px-3.5 pt-3.5 pb-1.5">
      <div className="flex min-w-0 items-center gap-2">
        {Icon && <Icon size={16} className={iconClass} />}
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold text-deepnavy">{title}</h2>
          {subtitle && <p className="truncate text-[11px] text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

const TONES = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  red: 'bg-rose-50 text-rose-700 border-rose-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  blue: 'bg-blue-50 text-blue-700 border-blue-100',
  violet: 'bg-violet-50 text-violet-700 border-violet-100',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
};
export function Badge({ tone = 'green', dot, children, className = '' }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium ${TONES[tone]} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}
const STATUS_TONE = { Success: 'green', Healthy: 'green', Online: 'green', Active: 'green', Processed: 'green', Processing: 'blue', Failed: 'red', Warning: 'amber', Paused: 'slate', Pending: 'amber', Retrying: 'blue', Resolved: 'green' };
export const StatusBadge = ({ status, dot = true }) => <Badge tone={STATUS_TONE[status] || 'slate'} dot={dot}>{status}</Badge>;

export function SourceTag({ source }) {
  const { apps } = useHub();
  const app = apps.find((item) => item.source === source);
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-2 w-2 rounded-full" style={{ background: app?.color || '#94a3b8' }} />
      {source}
    </span>
  );
}

const VARIANTS = {
  primary: 'glossy-btn',
  soft: 'bg-accent/15 text-navy hover:bg-accent/25 border border-accent/30',
  ghost: 'bg-white text-navy hover:bg-slate-50 border border-slate-200',
  danger: 'bg-white text-rose-600 hover:bg-rose-50 border border-rose-200',
};
export const Button = forwardRef(function Button({ variant = 'ghost', size = 'md', icon: Icon, loading = false, children, className = '', ...p }, ref) {
  const sz = size === 'sm' ? 'h-7 px-2.5 text-xs gap-1' : 'h-8 px-3 text-[13px] gap-1.5';
  const DisplayIcon = loading ? LoaderCircle : Icon;
  return (
    <button ref={ref} aria-busy={loading || undefined} className={`inline-flex items-center justify-center rounded-xl font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${sz} ${VARIANTS[variant]} ${className}`} {...p}>
      {DisplayIcon && <DisplayIcon size={size === 'sm' ? 13 : 14} className={loading ? 'animate-spin text-deepnavy' : ''} />}
      {children}
    </button>
  );
});

export function Toggle({ checked, onChange, label, id }) {
  return (
    <button id={id} type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg">
      <span className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-brand' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className = '', ...p }) {
  return (
    <div className={`relative ${className}`}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon-default" />
      <input className="input pl-9" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} {...p} />
    </div>
  );
}

const APP_DOTS = {
  CRM: 'var(--app-crm)',
  HRM: 'var(--app-hrm)',
  Dialer: 'var(--app-dialer)',
  PM: 'var(--app-pm)',
  'Project Management': 'var(--app-pm)',
};
const STATUS_DOTS = {
  Active: '#16a34a',
  Healthy: '#16a34a',
  Success: '#16a34a',
  Online: '#16a34a',
  Degraded: '#d97706',
  Warning: '#d97706',
  Paused: '#64748b',
  Disconnected: '#64748b',
  Down: '#dc2626',
  Failed: '#dc2626',
};

function normalizeOptions(options) {
  return options.map((option, index) => {
    const value = typeof option === 'string' ? option : option.value;
    const label = typeof option === 'string' ? option : option.label;
    return {
      ...((typeof option === 'string') ? {} : option),
      value: String(value),
      label: String(label),
      index,
      dotColor: typeof option === 'string' ? (APP_DOTS[option] || STATUS_DOTS[option]) : option.color,
    };
  });
}

function getAnchorElement(anchorRef) {
  const root = anchorRef.current;
  return root?.querySelector('button, [role="button"], [role="combobox"]') || root;
}

function PopoverLayer({
  open,
  onClose,
  anchorRef,
  children,
  kind = 'select',
  align = 'left',
  matchAnchor = true,
  panelClassName = '',
  panelId,
  panelRole,
  labelledBy,
  activeDescendant,
  multiSelect = false,
  panelRef,
  onPanelKeyDown,
}) {
  const location = useLocation();
  const localPanelRef = useRef(null);
  const actualPanelRef = panelRef || localPanelRef;
  const [position, setPosition] = useState(null);
  const [present, setPresent] = useState(open);
  const [closing, setClosing] = useState(false);
  const previousPath = useRef(location.pathname);
  const anchor = getAnchorElement(anchorRef);
  const nestedModal = Boolean(anchor?.closest('.modal-dialog'));

  useEffect(() => {
    if (open) {
      setPresent(true);
      setClosing(false);
      return undefined;
    }
    if (!present) return undefined;
    setClosing(true);
    const timer = setTimeout(() => {
      setPresent(false);
      setClosing(false);
      setPosition(null);
    }, 120);
    return () => clearTimeout(timer);
  }, [open, present]);

  useLayoutEffect(() => {
    if (!open || !present) return undefined;
    const updatePosition = () => {
      const trigger = getAnchorElement(anchorRef);
      const panel = actualPanelRef.current;
      if (!trigger || !panel) return;
      const rect = trigger.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const edge = 8;
      const maxWidth = Math.max(1, window.innerWidth - edge * 2);
      const panelWidth = matchAnchor
        ? Math.min(maxWidth, Math.max(rect.width, 180))
        : Math.min(maxWidth, Math.max(panelRect.width || 240, 180));
      const panelHeight = Math.min(panelRect.height || 240, window.innerHeight - edge * 2);
      const roomBelow = window.innerHeight - rect.bottom - edge;
      const roomAbove = rect.top - edge;
      const placeAbove = roomBelow < panelHeight && roomAbove > roomBelow;
      const top = placeAbove
        ? Math.max(edge, rect.top - panelHeight - edge)
        : Math.min(rect.bottom + edge, window.innerHeight - panelHeight - edge);
      const desiredLeft = align === 'right' ? rect.right - panelWidth : rect.left;
      const left = Math.min(Math.max(edge, desiredLeft), Math.max(edge, window.innerWidth - panelWidth - edge));
      const next = {
        top,
        left,
        ...(matchAnchor ? { width: panelWidth } : {}),
        transformOrigin: `${align === 'right' ? 'right' : 'left'} ${placeAbove ? 'bottom' : 'top'}`,
      };
      setPosition((current) => current && current.top === next.top && current.left === next.left && current.width === next.width
        ? current : next);
      panel.dataset.placement = placeAbove ? 'top' : 'bottom';
    };
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updatePosition);
    if (resizeObserver) {
      if (actualPanelRef.current) resizeObserver.observe(actualPanelRef.current);
      const trigger = getAnchorElement(anchorRef);
      if (trigger) resizeObserver.observe(trigger);
    }
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      resizeObserver?.disconnect();
    };
  }, [open, present, align, matchAnchor, anchorRef, actualPanelRef]);

  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      previousPath.current = location.pathname;
      if (open) onClose();
    }
  }, [location.pathname, open, onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (event) => {
      if (!getAnchorElement(anchorRef)?.contains(event.target) && !actualPanelRef.current?.contains(event.target)) onClose();
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
        getAnchorElement(anchorRef)?.focus();
      }
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, anchorRef, actualPanelRef, onClose]);

  if (!present) return null;
  return (
    <Portal>
      <div
        className="popover-backdrop"
        data-kind={kind}
        data-nested-modal={nestedModal || undefined}
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={actualPanelRef}
        id={panelId}
        role={panelRole}
        aria-labelledby={labelledBy}
        aria-activedescendant={activeDescendant}
        aria-multiselectable={multiSelect || undefined}
        data-kind={kind}
        data-nested-modal={nestedModal || undefined}
        data-closing={closing || undefined}
        className={`dropdown-panel ${panelClassName}`}
        style={{ ...position, visibility: position ? 'visible' : 'hidden' }}
        onKeyDown={onPanelKeyDown}
        data-no-reveal
      >
        {children}
      </div>
    </Portal>
  );
}

function getNextEnabledIndex(options, start, direction) {
  if (!options.length) return -1;
  for (let offset = 1; offset <= options.length; offset += 1) {
    const index = (start + direction * offset + options.length) % options.length;
    if (!options[index].disabled) return index;
  }
  return -1;
}

function focusNextAfter(element, backwards = false) {
  const selector = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const focusable = [...document.querySelectorAll(selector)].filter((node) => !node.closest('[aria-hidden="true"], [inert]'));
  const index = focusable.indexOf(element);
  focusable[index + (backwards ? -1 : 1)]?.focus();
}

function DropdownOption({ option, selected, active, id, onChoose, onHover, multiple = false }) {
  const Icon = option.icon;
  return (
    <div
      id={id}
      role="option"
      aria-selected={selected}
      aria-disabled={option.disabled || undefined}
      aria-checked={multiple ? selected : undefined}
      className={`dropdown-option ${selected ? 'dropdown-option--selected' : ''} ${active ? 'dropdown-option--active' : ''} ${option.disabled ? 'dropdown-option--disabled' : ''}`}
      onMouseEnter={() => !option.disabled && onHover()}
      onClick={() => !option.disabled && onChoose()}
    >
      {multiple && <span className={`dropdown-checkbox ${selected ? 'dropdown-checkbox--checked' : ''}`} aria-hidden="true">{selected && <Check size={12} />}</span>}
      {!multiple && option.dotColor && <span className="dropdown-option-dot" style={{ backgroundColor: option.dotColor }} aria-hidden="true" />}
      {!multiple && Icon && <Icon size={16} className="shrink-0 text-slate-500" aria-hidden="true" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{option.label}</span>
        {option.description && <span className="dropdown-option-description">{option.description}</span>}
      </span>
      {selected && !multiple && <Check size={16} className="dropdown-option-check shrink-0" aria-hidden="true" />}
    </div>
  );
}

function SheetHeader({ label, onClose }) {
  return (
    <div className="dropdown-sheet-header">
      <span className="dropdown-sheet-handle" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <button type="button" className="dropdown-sheet-close" aria-label={`Close ${label}`} onClick={onClose}><X size={18} /></button>
    </div>
  );
}

export function Select({
  value,
  onChange,
  options = [],
  label,
  variant = 'field',
  className = '',
  placeholder,
  icon: LeadingIcon,
  disabled = false,
  error,
  name,
  required,
  form,
  id,
}) {
  const uid = useId();
  const controlId = id || `${uid}-trigger`;
  const listId = `${uid}-listbox`;
  const labelId = `${uid}-label`;
  const normalized = normalizeOptions(options);
  const selectedValue = value == null ? '' : String(value);
  const selected = normalized.find((option) => option.value === selectedValue);
  const searchable = normalized.length >= 8;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(Math.max(0, normalized.findIndex((option) => option.value === selectedValue)));
  const anchorRef = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);
  const typeahead = useRef('');
  const typeaheadTimer = useRef(null);
  const filtered = normalized.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  const active = filtered.find((option) => option.index === activeIndex && !option.disabled) || filtered.find((option) => !option.disabled);
  const close = (restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) anchorRef.current?.querySelector('button')?.focus();
  };
  const choose = (option) => {
    onChange(option.value);
    close(true);
  };
  const toggle = () => {
    if (disabled) return;
    if (open) close();
    else {
      setActiveIndex(selected?.index ?? normalized.findIndex((option) => !option.disabled));
      setQuery('');
      setOpen(true);
    }
  };
  useEffect(() => {
    if (!open || !searchable) return undefined;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, searchable]);
  useEffect(() => {
    if (active) document.getElementById(`${listId}-option-${active.index}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);
  useEffect(() => () => clearTimeout(typeaheadTimer.current), []);
  const moveActive = (direction) => {
    const current = filtered.findIndex((option) => option.index === activeIndex);
    const nextFilteredIndex = getNextEnabledIndex(filtered, current < 0 ? (direction > 0 ? -1 : 0) : current, direction);
    if (nextFilteredIndex >= 0) setActiveIndex(filtered[nextFilteredIndex].index);
  };
  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) toggle();
      else moveActive(event.key === 'ArrowDown' ? 1 : -1);
    } else if (open && event.key === 'Home') {
      event.preventDefault();
      const first = filtered.find((option) => !option.disabled);
      if (first) setActiveIndex(first.index);
    } else if (open && event.key === 'End') {
      event.preventDefault();
      const last = [...filtered].reverse().find((option) => !option.disabled);
      if (last) setActiveIndex(last.index);
    } else if (open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      if (active) choose(active);
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (open && event.key === 'Tab') {
      event.preventDefault();
      const trigger = anchorRef.current?.querySelector('button');
      close();
      focusNextAfter(trigger, event.shiftKey);
    } else if (!open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      toggle();
    } else if (!open && event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      typeahead.current += event.key.toLowerCase();
      const match = normalized.find((option) => !option.disabled && option.label.toLowerCase().startsWith(typeahead.current));
      if (match) {
        setActiveIndex(match.index);
        onChange(match.value);
      }
      clearTimeout(typeaheadTimer.current);
      typeaheadTimer.current = setTimeout(() => { typeahead.current = ''; }, 600);
    }
  };
  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const option = event.key === 'Home'
        ? filtered.find((item) => !item.disabled)
        : [...filtered].reverse().find((item) => !item.disabled);
      if (option) setActiveIndex(option.index);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (active) choose(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      const trigger = anchorRef.current?.querySelector('button');
      close();
      focusNextAfter(trigger, event.shiftKey);
    }
  };
  const optionRows = filtered.map((option, index) => (
    <div key={option.index} className="dropdown-option-group" role="presentation">
      {option.group && option.group !== filtered[index - 1]?.group && <div className="dropdown-group-heading">{option.group}</div>}
      <DropdownOption
        id={`${listId}-option-${option.index}`}
        option={option}
        selected={option.value === selectedValue}
        active={option.index === active?.index}
        onHover={() => setActiveIndex(option.index)}
        onChoose={() => choose(option)}
      />
    </div>
  ));
  return (
    <div ref={anchorRef} className={`dropdown-field ${className}`}>
      <span id={labelId} className="sr-only">{label || placeholder || 'Select option'}</span>
      <select
        className="dropdown-native"
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        form={form}
        required={required}
        disabled={disabled}
        value={selectedValue}
        onChange={(event) => onChange(event.target.value)}
      >
        {normalized.map((option) => <option key={option.index} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
      <button
        id={controlId}
        type="button"
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active ? `${listId}-option-${active.index}` : undefined}
        aria-invalid={Boolean(error) || undefined}
        disabled={disabled}
        onClick={toggle}
        onKeyDown={handleKeyDown}
        className={`dropdown-trigger ${variant === 'toolbar' ? 'dropdown-trigger--toolbar' : ''} ${open ? 'dropdown-trigger--open' : ''} ${error ? 'dropdown-trigger--error' : ''}`}
      >
        {LeadingIcon && <LeadingIcon size={16} className="shrink-0 text-slate-500" aria-hidden="true" />}
        {!LeadingIcon && selected?.dotColor && <span className="dropdown-trigger-dot" style={{ backgroundColor: selected.dotColor }} aria-hidden="true" />}
        <span className={`min-w-0 flex-1 truncate ${selected ? '' : 'dropdown-placeholder'}`}>{selected?.label || placeholder || 'Select…'}</span>
        <ChevronDown size={16} className={`dropdown-chevron shrink-0 ${open ? 'dropdown-chevron--open' : ''}`} aria-hidden="true" />
      </button>
      {error && <span className="dropdown-error" role="alert">{error}</span>}
      <span className="sr-only" aria-live="polite">{selected?.label || ''}</span>
      <PopoverLayer
        open={open}
        onClose={() => close()}
        anchorRef={anchorRef}
        panelRef={panelRef}
        kind="select"
        panelClassName={variant === 'toolbar' ? 'pagination-dropdown-panel' : ''}
      >
        <SheetHeader label={label || 'Select option'} onClose={() => close(true)} />
        {searchable && (
          <div className="dropdown-search-wrap">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon-default" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              className="dropdown-search"
              aria-label={`Search ${label || 'options'}`}
              aria-controls={listId}
              aria-activedescendant={active ? `${listId}-option-${active.index}` : undefined}
              placeholder="Search…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                const match = normalized.find((option) => !option.disabled && option.label.toLowerCase().includes(event.target.value.toLowerCase()));
                if (match) setActiveIndex(match.index);
              }}
              onKeyDown={handleSearchKeyDown}
            />
          </div>
        )}
        <div
          id={listId}
          className="dropdown-options"
          role="listbox"
          aria-labelledby={labelId}
          aria-activedescendant={open && active ? `${listId}-option-${active.index}` : undefined}
        >
          {filtered.length ? optionRows : <div className="dropdown-empty">No results</div>}
        </div>
      </PopoverLayer>
    </div>
  );
}

export function MultiSelect({
  value = [],
  onChange,
  options = [],
  label,
  className = '',
  placeholder,
  disabled = false,
  error,
  name,
  id,
}) {
  const uid = useId();
  const listId = `${uid}-listbox`;
  const labelId = `${uid}-label`;
  const normalized = normalizeOptions(options);
  const selectedValues = value.map(String);
  const selected = normalized.filter((option) => selectedValues.includes(option.value));
  const searchable = normalized.length >= 8;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const anchorRef = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);
  const controlId = id || `${uid}-trigger`;
  const filtered = normalized.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));
  const activeOption = filtered.find((option) => option.index === activeIndex && !option.disabled);
  const close = (restoreFocus = false) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) anchorRef.current?.querySelector('button')?.focus();
  };
  const toggleValue = (option) => {
    if (selectedValues.includes(option.value)) onChange(selectedValues.filter((item) => item !== option.value));
    else onChange([...selectedValues, option.value]);
  };
  useEffect(() => {
    if (!open || !searchable) return undefined;
    const frame = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open, searchable]);
  useEffect(() => {
    if (open) document.getElementById(`${listId}-option-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, listId, open]);
  const moveActive = (direction) => {
    const current = filtered.findIndex((option) => option.index === activeIndex);
    const next = getNextEnabledIndex(filtered, current < 0 ? (direction > 0 ? -1 : 0) : current, direction);
    if (next >= 0) setActiveIndex(filtered[next].index);
  };
  const onPanelKeyDown = (event) => {
    if (event.target === searchRef.current && event.key === ' ') return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const option = event.key === 'Home'
        ? filtered.find((item) => !item.disabled)
        : [...filtered].reverse().find((item) => !item.disabled);
      if (option) setActiveIndex(option.index);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const option = filtered.find((item) => item.index === activeIndex && !item.disabled);
      if (option) toggleValue(option);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      event.preventDefault();
      close();
      focusNextAfter(anchorRef.current?.querySelector('button'), event.shiftKey);
    }
  };
  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setActiveIndex(selected[0]?.index ?? normalized.findIndex((option) => !option.disabled));
        setOpen(true);
      } else moveActive(event.key === 'ArrowDown' ? 1 : -1);
    } else if (!open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      setOpen(true);
    } else if (open && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      const option = filtered.find((item) => item.index === activeIndex && !item.disabled);
      if (option) toggleValue(option);
    } else if (open && event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (open && event.key === 'Tab') {
      event.preventDefault();
      const trigger = anchorRef.current?.querySelector('button');
      close();
      focusNextAfter(trigger, event.shiftKey);
    }
  };
  const filteredRows = filtered.map((option) => (
    <DropdownOption
      key={option.index}
      id={`${listId}-option-${option.index}`}
      option={option}
      selected={selectedValues.includes(option.value)}
      active={option.index === activeIndex}
      multiple
      onHover={() => setActiveIndex(option.index)}
      onChoose={() => toggleValue(option)}
    />
  ));
  return (
    <div ref={anchorRef} className={`dropdown-field ${className}`}>
      <span id={labelId} className="sr-only">{label || placeholder || 'Select options'}</span>
      <select
        className="dropdown-native"
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        multiple
        disabled={disabled}
        value={selectedValues}
        onChange={(event) => onChange([...event.target.selectedOptions].map((option) => option.value))}
      >
        {normalized.map((option) => <option key={option.index} value={option.value} disabled={option.disabled}>{option.label}</option>)}
      </select>
      <button
        id={controlId}
        type="button"
        role="combobox"
        aria-labelledby={labelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && activeOption ? `${listId}-option-${activeOption.index}` : undefined}
        disabled={disabled}
        onClick={() => {
          setOpen((current) => {
            if (!current) setActiveIndex(selected[0]?.index ?? normalized.findIndex((option) => !option.disabled));
            return !current;
          });
          setQuery('');
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`dropdown-trigger ${open ? 'dropdown-trigger--open' : ''} ${error ? 'dropdown-trigger--error' : ''}`}
      >
        <span className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden">
          {selected.length ? (
            <>
              {selected.slice(0, 2).map((option) => <span key={option.value} className="dropdown-chip">{option.label}</span>)}
              {selected.length > 2 && <span className="dropdown-chip dropdown-chip--more">+{selected.length - 2}</span>}
            </>
          ) : <span className="dropdown-placeholder">{placeholder || 'Select…'}</span>}
        </span>
        <ChevronDown size={16} className={`dropdown-chevron shrink-0 ${open ? 'dropdown-chevron--open' : ''}`} aria-hidden="true" />
      </button>
      <span className="sr-only" aria-live="polite">{selected.map((option) => option.label).join(', ')}</span>
      <PopoverLayer
        open={open}
        onClose={() => close()}
        anchorRef={anchorRef}
        panelRef={panelRef}
        kind="select"
        onPanelKeyDown={onPanelKeyDown}
      >
        <SheetHeader label={label || 'Select options'} onClose={() => close(true)} />
        {searchable && (
          <div className="dropdown-search-wrap">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-icon-default" aria-hidden="true" />
            <input
              ref={searchRef}
              type="search"
              className="dropdown-search"
              aria-label={`Search ${label || 'options'}`}
              aria-controls={listId}
              aria-activedescendant={activeOption ? `${listId}-option-${activeOption.index}` : undefined}
              placeholder="Search…"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                const match = normalized.find((option) => !option.disabled && option.label.toLowerCase().includes(event.target.value.toLowerCase()));
                if (match) setActiveIndex(match.index);
              }}
            />
          </div>
        )}
        <div
          id={listId}
          className="dropdown-options"
          role="listbox"
          aria-labelledby={labelId}
          aria-activedescendant={open && activeOption ? `${listId}-option-${activeOption.index}` : undefined}
          aria-multiselectable="true"
        >
          {filteredRows.length ? filteredRows : <div className="dropdown-empty">No results</div>}
        </div>
        <div className="dropdown-multiselect-footer">
          <button type="button" onClick={() => onChange([])}>Clear</button>
          <button type="button" onClick={() => onChange(normalized.filter((option) => !option.disabled).map((option) => option.value))}>Select all</button>
        </div>
      </PopoverLayer>
    </div>
  );
}

export function Menu({ trigger, children, align = 'right', className = '', panelClassName = '' }) {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const anchorRef = useRef(null);
  const panelRef = useRef(null);
  const close = () => setOpen(false);
  const triggerNode = typeof trigger === 'function' ? trigger(open) : trigger;
  const triggerElement = isValidElement(triggerNode)
    ? cloneElement(triggerNode, {
      id: triggerNode.props.id || `${menuId}-trigger`,
      'aria-haspopup': triggerNode.props['aria-haspopup'] || 'menu',
      'aria-expanded': open,
      'aria-controls': `${menuId}-panel`,
      onKeyDown: (event) => {
        triggerNode.props.onKeyDown?.(event);
        if (event.key === 'ArrowDown' && !event.defaultPrevented) {
          event.preventDefault();
          setOpen(true);
        }
      },
    })
    : triggerNode;
  useEffect(() => {
    if (!open) return undefined;
    const frame = requestAnimationFrame(() => panelRef.current?.querySelector('[role="menuitem"]')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const handleMenuKeyDown = (event) => {
    const items = [...(panelRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') || [])];
    if (!items.length) return;
    const index = items.indexOf(document.activeElement);
    let next = -1;
    if (event.key === 'ArrowDown') next = (index + 1) % items.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next >= 0) {
      event.preventDefault();
      items[next].focus();
    } else if (event.key === 'Tab') close();
  };
  return (
    <>
      <div ref={anchorRef} className={`relative ${className}`} onClick={() => setOpen((current) => !current)}>
        {triggerElement}
      </div>
      <PopoverLayer
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        panelRef={panelRef}
        panelId={`${menuId}-panel`}
        panelRole="menu"
        labelledBy={`${menuId}-trigger`}
        kind="menu"
        align={align}
        matchAnchor={false}
        panelClassName={`menu-pop ${panelClassName}`}
        onPanelKeyDown={handleMenuKeyDown}
      >
        {typeof children === 'function' ? children(close) : children}
      </PopoverLayer>
    </>
  );
}

export function MenuItem({ icon: Icon, active, danger, children, className = '', ...p }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`menu-item ${active ? 'menu-item--active' : ''} ${danger ? 'menu-item--danger' : ''} ${className}`}
      {...p}
    >
      {Icon && <Icon size={16} className="text-slate-500" />}
      <span className="flex-1">{children}</span>
      {active && <Check size={15} className="menu-item-check" />}
    </button>
  );
}

export function RowActions({ actions = [], label = 'Row actions', leading = null, mobileExpanded = false }) {
  const visibleActions = actions.filter(Boolean);
  if (!visibleActions.length) return null;
  const directActions = visibleActions.map((action) => {
    const Icon = action.icon;
    return (
      <button
        key={action.label}
        type="button"
        className={`row-action-button ${action.danger ? 'row-action-button--danger' : ''}`}
        aria-label={action.label}
        title={action.label}
        disabled={action.disabled}
        onClick={action.onClick}
      >
        {Icon && <Icon size={15} aria-hidden="true" />}
        <span>{action.label}</span>
      </button>
    );
  });
  return (
    <div className={`row-actions ${mobileExpanded ? 'row-actions--mobile-expanded' : ''}`} aria-label={label}>
      {leading}
      <div className="row-actions-inline">{directActions}</div>
      <div className="row-actions-more">
        <Menu trigger={<button type="button" className="row-actions-more-trigger" aria-label={label}>More</button>}>
          {(close) => (
            <div className="row-actions-menu">
              {visibleActions.map((action, index) => {
                const Icon = action.icon;
                return (
                  <Fragment key={action.label}>
                    {action.danger && index > 0 && <div className="profile-menu-divider" role="separator" />}
                    <MenuItem
                      icon={Icon}
                      danger={action.danger}
                      disabled={action.disabled}
                      onClick={() => { close(); action.onClick(); }}
                    >
                      {action.label}
                    </MenuItem>
                  </Fragment>
                );
              })}
            </div>
          )}
        </Menu>
      </div>
    </div>
  );
}

let openModalCount = 0;
let restoreModalState = null;
const modalStack = [];

function lockModalBackground() {
  if (openModalCount === 0) {
    const root = document.getElementById('root');
    restoreModalState = {
      root,
      inert: root?.inert || false,
      ariaHidden: root?.getAttribute('aria-hidden'),
      bodyOverflow: document.body.style.overflow,
    };
    if (root) {
      root.inert = true;
      root.setAttribute('aria-hidden', 'true');
    }
    document.body.style.overflow = 'hidden';
  }
  openModalCount += 1;
  return () => {
    openModalCount -= 1;
    if (openModalCount !== 0 || !restoreModalState) return;
    const { root, inert, ariaHidden, bodyOverflow } = restoreModalState;
    if (root) {
      root.inert = inert;
      if (ariaHidden === null) root.removeAttribute('aria-hidden');
      else root.setAttribute('aria-hidden', ariaHidden);
    }
    document.body.style.overflow = bodyOverflow;
    restoreModalState = null;
  };
}

export function Modal({ title, onClose, children, footer, initialFocusRef }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement;
    const releaseBackground = lockModalBackground();
    modalStack.push(dialogRef.current);
    const onKeyDown = (event) => {
      if (modalStack[modalStack.length - 1] !== dialogRef.current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialogRef.current.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    const frame = requestAnimationFrame(() => {
      const target = initialFocusRef?.current || dialogRef.current?.querySelector('button:not([disabled])') || dialogRef.current;
      target?.focus();
    });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      const index = modalStack.lastIndexOf(dialogRef.current);
      if (index !== -1) modalStack.splice(index, 1);
      releaseBackground();
      if (previous?.isConnected) previous.focus?.();
    };
  }, [initialFocusRef]);
  return (
    <Portal>
      <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRef.current(); }}>
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="modal-dialog" onMouseDown={(event) => event.stopPropagation()}>
          <div className="modal-header">
            <h3 className="text-base font-semibold text-ink">{title}</h3>
            <button onClick={() => closeRef.current()} aria-label="Close" className="rounded-lg p-1.5 text-icon-default hover:bg-slate-100"><X size={18} /></button>
          </div>
          <div className="modal-body">{children}</div>
          {footer && <div className="modal-footer">{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

export function EntityFormModal({
  title,
  fields,
  initialValues,
  validator,
  onSave,
  onClose,
  saveLabel = 'Save changes',
  successMessage = 'Changes saved',
}) {
  const { toast } = useHub();
  const [values, setValues] = useState(initialValues);
  const [touched, setTouched] = useState({});
  const [showDiscard, setShowDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const changed = JSON.stringify(values) !== JSON.stringify(initialValues);
  const errors = {};

  fields.forEach((field) => {
    const value = values[field.key];
    if (field.required && (value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0))) {
      errors[field.key] = `${field.label} is required`;
    } else if (field.type === 'url' && value) {
      try { new URL(value); } catch { errors[field.key] = 'Enter a valid URL'; }
    } else if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors[field.key] = 'Enter a valid email address';
    } else if (field.type === 'number' && value !== '' && value !== undefined) {
      const number = Number(value);
      if (!Number.isFinite(number) || (field.min !== undefined && number < field.min) || (field.max !== undefined && number > field.max)) {
        errors[field.key] = field.validationMessage || `Enter a value between ${field.min ?? 'any'} and ${field.max ?? 'any'}`;
      }
    }
    if (!errors[field.key] && typeof field.validate === 'function') errors[field.key] = field.validate(value, values) || '';
  });
  Object.assign(errors, validator?.(values) || {});
  const invalid = Object.values(errors).some(Boolean);
  const update = (key, value) => setValues((current) => ({ ...current, [key]: value }));
  const requestClose = () => {
    if (changed) setShowDiscard(true);
    else onClose();
  };
  const save = async (event) => {
    event.preventDefault();
    setTouched(Object.fromEntries(fields.map((field) => [field.key, true])));
    if (invalid || !changed || saving) return;
    setSaving(true);
    try {
      const saved = await onSave(values);
      if (saved === false) return;
      toast(successMessage);
      onClose();
    } catch (error) {
      toast(error.message || 'Unable to save changes.', 'error');
    } finally {
      setSaving(false);
    }
  };
  const reset = () => { setValues(initialValues); setTouched({}); };

  return (
    <>
      <Modal
        title={title}
        onClose={requestClose}
        footer={(
          <>
            <Button type="button" onClick={reset} disabled={!changed || saving}>Reset</Button>
            <Button type="button" onClick={requestClose} disabled={saving}>Cancel</Button>
            <Button type="submit" form="entity-edit-form" variant="primary" loading={saving} disabled={!changed || invalid || saving}>{saving ? 'Saving…' : saveLabel}</Button>
          </>
        )}
      >
        <form id="entity-edit-form" className="entity-form-grid" onSubmit={save} noValidate>
          {fields.map((field) => {
            const error = touched[field.key] ? errors[field.key] : '';
            const controlId = `entity-${field.key}`;
            const controlProps = {
              id: controlId,
              'aria-invalid': Boolean(error),
              'aria-describedby': error ? `${controlId}-error` : undefined,
              onBlur: () => setTouched((current) => ({ ...current, [field.key]: true })),
            };
            let control;
            if (field.type === 'select') {
              control = <Select id={controlId} label={field.label} value={values[field.key] ?? ''} options={field.options} onChange={(value) => update(field.key, value)} error={error} />;
            } else if (field.type === 'multiselect') {
              control = <MultiSelect id={controlId} label={field.label} value={values[field.key] || []} options={field.options} onChange={(value) => update(field.key, value)} error={error} />;
            } else if (field.type === 'toggle') {
              control = <Toggle id={controlId} label={field.label} checked={Boolean(values[field.key])} onChange={(value) => update(field.key, value)} />;
            } else if (field.type === 'checkboxes') {
              control = (
                <MultiSelect
                  id={controlId}
                  label={field.label}
                  value={values[field.key] || []}
                  options={field.options}
                  onChange={(value) => update(field.key, value)}
                  error={error}
                />
              );
            } else {
              control = (
                <input
                  {...controlProps}
                  className={`input ${error ? 'input-error' : ''}`}
                  type={field.type === 'number' ? 'number' : field.type === 'url' ? 'url' : field.type === 'email' ? 'email' : field.type === 'password' ? 'password' : 'text'}
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  required={field.required}
                  value={values[field.key] ?? ''}
                  onChange={(event) => update(field.key, field.type === 'number' && event.target.value !== '' ? Number(event.target.value) : event.target.value)}
                  placeholder={field.placeholder}
                />
              );
            }
            return (
              <div key={field.key} className={`entity-form-field ${field.fullWidth ? 'entity-form-field--full' : ''}`}>
                <label className="label" htmlFor={controlId}>{field.label}</label>
                {control}
                {error && field.type !== 'select' && <p id={`${controlId}-error`} className="entity-form-error" role="alert">{error}</p>}
              </div>
            );
          })}
        </form>
      </Modal>
      {showDiscard && (
        <Modal
          title="Discard unsaved changes?"
          onClose={() => setShowDiscard(false)}
          footer={(
            <>
              <Button type="button" onClick={() => setShowDiscard(false)}>Keep editing</Button>
              <Button type="button" variant="danger" onClick={() => { setShowDiscard(false); onClose(); }}>Discard changes</Button>
            </>
          )}
        >
          <p className="text-sm text-slate-600">Your unsaved edits will be lost.</p>
        </Modal>
      )}
    </>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = 'Confirm', onClose, onConfirm }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={(
        <>
          <Button type="button" onClick={onClose}>Cancel</Button>
          <Button type="button" variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </>
      )}
    >
      <p className="text-sm text-slate-600">{message}</p>
    </Modal>
  );
}

export function CopyButton({ value, label = 'value' }) {
  const { toast } = useHub();
  const copy = (event) => {
    event.stopPropagation();
    if (!navigator.clipboard?.writeText) {
      toast('Clipboard access is unavailable', 'error');
      return;
    }
    navigator.clipboard.writeText(String(value)).then(
      () => toast(`${label} copied to clipboard`, 'info'),
      () => toast(`Unable to copy ${label}`, 'error'),
    );
  };
  return (
    <button type="button" className="copy-button" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={copy}>
      <Copy size={14} aria-hidden="true" />
    </button>
  );
}

const isLowPriority = (column) => column.priority === 'low' || column.priority === 0;
const getColumnStyle = (column) => {
  if (!column.width && !column.minWidth) return undefined;
  return {
    ...(column.width ? { width: column.width } : {}),
    ...(column.minWidth ? { minWidth: column.minWidth } : {}),
  };
};
const getTableCellText = (row, column) => {
  const value = typeof column.getText === 'function' ? column.getText(row) : row[column.key];
  if (value === null || value === undefined || value === '') return '';
  return Array.isArray(value) ? value.join(', ') : String(value);
};

export function DataTable({
  columns,
  rows,
  rowKey = 'id',
  empty = 'No records match your filters.',
  minWidth = 760,
  label,
  className = '',
  mobileCardClassName = '',
  mobileLabelClassName = '',
  mobileValueClassName = '',
  highlightRowKey,
}) {
  const scrollRef = useRef(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return undefined;
    const updateOverflow = () => setHasOverflow(node.scrollWidth > node.clientWidth + 1);
    updateOverflow();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateOverflow);
      return () => window.removeEventListener('resize', updateOverflow);
    }
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(node);
    return () => observer.disconnect();
  }, [columns.length, rows.length, minWidth]);

  const mobileColumns = columns
    .filter((column) => column.mobile !== false)
    .sort((a, b) => Number(Boolean(b.primary)) - Number(Boolean(a.primary)));

  return (
    <div className={`data-table-wrap ${className} ${hasOverflow ? 'data-table-wrap--overflow' : ''}`}>
      <div ref={scrollRef} className="table-wrap data-table-scroller">
      <div className="data-table-desktop">
      <table className="data-table w-full" aria-label={label} style={{ minWidth }}>
        <thead>
          <tr>{columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={`th ${column.className || ''} ${column.primary ? 'data-table-cell--primary' : ''} ${isLowPriority(column) ? 'data-table-col--low' : ''} ${column.align ? `data-table-align-${column.align}` : ''}`}
              style={getColumnStyle(column)}
            >
              {column.label}
            </th>
          ))}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="data-table-empty py-10 text-center text-sm text-text-secondary">{empty}</td></tr>
          ) : rows.map((row, rowIndex) => {
            const hiddenDetails = columns
              .filter(isLowPriority)
              .map((column) => {
                const text = getTableCellText(row, column);
                return text ? `${column.label}: ${text}` : '';
              })
              .filter(Boolean)
              .join('\n');
            return (
            <tr key={row[rowKey] ?? rowIndex} className={`tr ${highlightRowKey != null && row[rowKey] === highlightRowKey ? 'data-table-row-saved' : ''}`} title={hiddenDetails || undefined}>
              {columns.map((column) => {
                const value = column.render ? column.render(row) : row[column.key];
                const text = getTableCellText(row, column);
                const copyValue = column.copyable
                  ? typeof column.getCopyValue === 'function' ? column.getCopyValue(row) : row[column.key]
                  : null;
                const content = column.copyable && copyValue !== null && copyValue !== undefined ? (
                  <div className="data-table-copy-cell">
                    <span className={`data-table-cell-content ${column.primary ? 'data-table-cell-content--primary' : ''}`}>{value}</span>
                    <CopyButton value={copyValue} label={column.copyLabel || column.label.toLowerCase()} />
                  </div>
                ) : column.primary ? (
                  <span className="data-table-cell-content data-table-cell-content--primary">{value}</span>
                ) : value;
                return (
                  <td
                    key={column.key}
                    className={`td ${column.className || ''} ${column.primary ? 'data-table-cell--primary' : ''} ${isLowPriority(column) ? 'data-table-col--low' : ''} ${column.align ? `data-table-align-${column.align}` : ''}`}
                    title={column.title === false || !text ? undefined : text}
                    style={getColumnStyle(column)}
                  >
                    {content}
                  </td>
                );
              })}
            </tr>
            );
          })}
        </tbody>
      </table>
      </div>
      <div className="data-table-mobile" role="list">
        {rows.length === 0 ? (
          <div className="data-table-mobile-empty" role="status">{empty}</div>
        ) : rows.map((row, rowIndex) => {
          const primaryColumn = mobileColumns.find((column) => column.primary);
          const primaryText = primaryColumn ? getTableCellText(row, primaryColumn) : '';
          const hiddenDetails = columns
            .filter(isLowPriority)
            .map((column) => {
              const text = getTableCellText(row, column);
              return text ? `${column.label}: ${text}` : '';
            })
            .filter(Boolean)
            .join('\n');
          return (
            <article
              key={`mobile-${row[rowKey] ?? rowIndex}`}
              className={`data-table-mobile-card hub-row ${mobileCardClassName} ${highlightRowKey != null && row[rowKey] === highlightRowKey ? 'data-table-row-saved' : ''}`}
              role="listitem"
              title={hiddenDetails || primaryText || undefined}
            >
              {mobileColumns.map((column) => {
                const value = column.render ? column.render(row) : row[column.key];
                const copyValue = column.copyable
                  ? typeof column.getCopyValue === 'function' ? column.getCopyValue(row) : row[column.key]
                  : null;
                const content = column.copyable && copyValue !== null && copyValue !== undefined ? (
                  <div className="data-table-copy-cell">
                    <span className={`data-table-cell-content ${column.primary ? 'data-table-cell-content--primary' : ''}`}>{value}</span>
                    <CopyButton value={copyValue} label={column.copyLabel || column.label.toLowerCase()} />
                  </div>
                ) : value;
                const isAction = column.mobileAction || column.key === 'a' || column.key === 'action';
                return (
                  <div
                    key={column.key}
                    className={`data-table-card-field ${column.primary ? 'data-table-card-field--primary' : ''} ${isAction ? 'data-table-card-field--action' : ''} ${column.mobileFullWidth ? 'data-table-card-field--full' : ''} ${column.mobileLabel === false ? 'data-table-card-field--no-label' : ''}`}
                  >
                    {column.mobileLabel !== false && <span className={`data-table-card-label ${mobileLabelClassName}`}>{column.label}</span>}
                    <div className={`data-table-card-value ${mobileValueClassName}`}>{content}</div>
                  </div>
                );
              })}
            </article>
          );
        })}
      </div>
      </div>
    </div>
  );
}

function StablePillLabel({ label, selected }) {
  return (
    <span className="stable-pill-label">
      <span className="stable-pill-label-measure" aria-hidden="true">{label}</span>
      <span className={`stable-pill-label-text ${selected ? 'stable-pill-label-text--selected' : ''}`}>{label}</span>
    </span>
  );
}

export function Tabs({ tabs, value, onChange, id, label = 'Sections' }) {
  const generatedId = useId();
  const tabsId = id || generatedId;
  const selectTab = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    else return;
    event.preventDefault();
    onChange(tabs[nextIndex].value);
    event.currentTarget.parentElement?.querySelectorAll('[role="tab"]')[nextIndex]?.focus();
  };
  return (
    <div className="tabs-list flex gap-1 overflow-x-auto rounded-xl border bg-white/70 p-1" style={{ borderColor: 'var(--line)' }} role="tablist" aria-label={label}>
      {tabs.map((t, index) => {
        const selected = value === t.value;
        return (
          <button
            key={t.value}
            id={`${tabsId}-tab-${t.value}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${tabsId}-panel`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(t.value)}
            onKeyDown={(event) => selectTab(event, index)}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border border-transparent px-3.5 py-1.5 text-sm font-medium ${selected ? 'glossy-btn-navy' : ''}`}
          >
            <StablePillLabel label={t.label} selected={selected} />
          </button>
        );
      })}
    </div>
  );
}

export function SegmentedControl({ options, value, onChange, label, className = '', trailing = null }) {
  const normalized = options.map((option) => (
    typeof option === 'string'
      ? { value: option, label: option }
      : { ...option, value: String(option.value), label: String(option.label) }
  ));
  return (
    <div className={className} role="group" aria-label={label}>
      {normalized.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`segmented-control-option shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium ${selected ? 'glossy-btn-navy' : ''}`}
          >
            <StablePillLabel label={option.label} selected={selected} />
          </button>
        );
      })}
      {trailing}
    </div>
  );
}

export function download(filename, content, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
