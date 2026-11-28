import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'red' | 'ink' | 'outline' | 'ghost';

export interface BtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  sub?: string;
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  block?: boolean;
}

export function Btn({
  label,
  sub,
  variant = 'outline',
  size = 'md',
  block = false,
  className = '',
  type = 'button',
  ...rest
}: BtnProps) {
  return (
    <button
      type={type}
      className={`df-btn df-btn--${variant} ${size === 'sm' ? 'df-btn--sm' : ''} ${
        block ? 'df-btn--block' : ''
      } ${className}`.trim()}
      {...rest}
    >
      <span className="df-btn__label">{label}</span>
      {sub ? <span className="df-btn__sub">{sub}</span> : null}
    </button>
  );
}

export interface FieldProps {
  en: string;
  zh?: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ en, zh, hint, error, htmlFor, children, className = '' }: FieldProps) {
  return (
    <div className={`df-field ${className}`.trim()}>
      <label className="df-field__head" htmlFor={htmlFor}>
        <span className="df-field__en">{en}</span>
        {zh ? <span className="df-field__zh">{zh}</span> : null}
      </label>
      {children}
      {hint ? <p className="df-field__hint">{hint}</p> : null}
      {error ? <p className="df-field__error">{error}</p> : null}
    </div>
  );
}

export function Scale({
  value,
  onChange,
  low,
  high,
  name,
}: {
  value: number;
  onChange: (n: number) => void;
  low?: string;
  high?: string;
  name?: string;
}) {
  return (
    <div className="df-scale" role="group" aria-label={name}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          type="button"
          key={n}
          className={`df-scale__item ${value === n ? 'is-active' : ''}`}
          aria-pressed={value === n}
          onClick={() => onChange(n)}
        >
          {n}
        </button>
      ))}
      {low || high ? (
        <div className="df-scale__legend">
          <span>{low}</span>
          <span>{high}</span>
        </div>
      ) : null}
    </div>
  );
}

export interface Option {
  value: string;
  label: string;
}

export function Chips({
  options,
  value,
  onChange,
  exclusive,
  ariaLabel,
}: {
  options: Option[];
  value: string[];
  onChange: (next: string[]) => void;
  exclusive?: string;
  ariaLabel?: string;
}) {
  const toggle = (next: string) => {
    if (exclusive && next === exclusive) {
      onChange([exclusive]);
      return;
    }
    if (value.includes(next)) {
      const filtered = value.filter((v) => v !== next);
      onChange(filtered.length ? filtered : exclusive ? [exclusive] : []);
    } else {
      const base = exclusive ? value.filter((v) => v !== exclusive) : value;
      onChange([...base, next]);
    }
  };
  return (
    <div className="df-chips" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className={`df-chip ${value.includes(option.value) ? 'is-active' : ''}`}
          aria-pressed={value.includes(option.value)}
          onClick={() => toggle(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Segmented({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Option[];
  value: string;
  onChange: (next: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="df-segmented" role="group" aria-label={ariaLabel}>
      {options.map((option) => (
        <button
          type="button"
          key={option.value}
          className={`df-segmented__item ${value === option.value ? 'is-active' : ''}`}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="df-toggle-row">
      <div className="df-toggle-row__copy">
        <span className="df-toggle-row__label">{label}</span>
        {description ? <span className="df-toggle-row__desc">{description}</span> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`df-switch ${checked ? 'is-on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="df-switch__dot" />
      </button>
    </div>
  );
}

export function Badge({
  children,
  tone = 'line',
}: {
  children: ReactNode;
  tone?: 'line' | 'red' | 'ink' | 'muted' | 'blue';
}) {
  return <span className={`df-badge df-badge--${tone}`}>{children}</span>;
}

export function Stat({
  value,
  label,
  sub,
  tone = 'ink',
}: {
  value: ReactNode;
  label: string;
  sub?: string;
  tone?: 'ink' | 'red';
}) {
  return (
    <div className={`df-stat df-stat--${tone}`}>
      <span className="df-stat__value">{value}</span>
      <span className="df-stat__label">{label}</span>
      {sub ? <span className="df-stat__sub">{sub}</span> : null}
    </div>
  );
}

export function EmptyState({
  kicker,
  title,
  description,
  children,
}: {
  kicker: string;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="df-empty">
      <span className="df-empty__kicker">{kicker}</span>
      <h3 className="df-empty__title">{title}</h3>
      <p className="df-empty__desc">{description}</p>
      {children ? <div className="df-empty__actions">{children}</div> : null}
    </div>
  );
}
