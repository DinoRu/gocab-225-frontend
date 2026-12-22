"use client";

export function QtyStepper({
  value,
  min,
  max,
  onChange,
  disabled,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="qty-stepper">
      <button type="button" disabled={disabled || value <= min} onClick={() => onChange(value - 1)} aria-label="Diminuer">
        −
      </button>
      <input
        className="num"
        inputMode="numeric"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          const n = Number(e.target.value.replace(/\D/g, ""));
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
        aria-label="Quantité"
      />
      <button type="button" disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label="Augmenter">
        +
      </button>
    </div>
  );
}
