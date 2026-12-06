"use client";

import { Children, Fragment, isValidElement, useEffect, useId, useRef, useState } from "react";
import type { ReactNode, SelectHTMLAttributes } from "react";

type OptionProps = { children?: ReactNode; value?: string | number; label?: string; disabled?: boolean };
type Option = { value: string; label: string; disabled: boolean };
type Props = SelectHTMLAttributes<HTMLSelectElement> & { pickerLabel: string; searchable?: boolean };

function plainText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (isValidElement<{ children?: ReactNode }>(node)) return plainText(node.props.children);
  return Children.toArray(node).map((item) => typeof item === "string" || typeof item === "number" || isValidElement(item) ? plainText(item) : "").join("");
}

function readOptions(children: ReactNode, disabled = false): Option[] {
  return Children.toArray(children).flatMap((node) => {
    if (!isValidElement<OptionProps>(node)) return [];
    if (node.type === Fragment || node.type === "optgroup") return readOptions(node.props.children, disabled || !!node.props.disabled);
    if (node.type !== "option") return [];
    const label = (node.props.label ?? plainText(node.props.children)).replace(/\s+/g, " ").trim();
    return [{ value: String(node.props.value ?? label), label, disabled: disabled || !!node.props.disabled }];
  });
}

export default function ChoiceButtons({ children, value, defaultValue, disabled, className, pickerLabel, searchable, multiple, onInvalid, ...props }: Props) {
  const options = readOptions(children);
  const firstValue = options.find((option) => !option.disabled)?.value ?? "";
  const [uncontrolled, setUncontrolled] = useState(defaultValue === undefined ? null : String(defaultValue));
  const [query, setQuery] = useState("");
  const [invalid, setInvalid] = useState(false);
  const control = useRef<HTMLSelectElement>(null);
  const buttons = useRef<HTMLSpanElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const selected = value === undefined ? uncontrolled ?? firstValue : String(value);
  const selectedLabel = options.find((option) => option.value === selected)?.label;
  const long = searchable || options.length > 6;
  const normalized = query.trim().toLocaleLowerCase();
  const results = normalized ? options.filter((item) => item.label.toLocaleLowerCase().includes(normalized)) : options;

  useEffect(() => {
    const input = control.current;
    const form = input?.form;
    if (!input || !form || value !== undefined) return;
    const reset = () => queueMicrotask(() => { setUncontrolled(input.value); setInvalid(false); });
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [value]);

  if (multiple) return <select {...props} multiple value={value} defaultValue={defaultValue} disabled={disabled} className={className} onInvalid={onInvalid}>{children}</select>;

  function choose(option: Option) {
    const select = control.current;
    if (!select || select.disabled || option.disabled) return;
    select.value = option.value;
    if (value === undefined) setUncontrolled(option.value);
    if (option.value) setInvalid(false);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    dialog.current?.close();
  }

  function renderOption(option: Option, index: number) {
    const active = selected === option.value;
    return <button type="button" key={option.value + ":" + index} className="choice-chip" aria-pressed={active}
      disabled={disabled || option.disabled} onClick={() => choose(option)}>
      {active && <span aria-hidden="true" className="choice-check">✓</span>}
      {option.label}
    </button>;
  }

  return <span className="choice-field" data-invalid={invalid || undefined}>
    <select {...props} ref={control} defaultValue={defaultValue} value={value} disabled={disabled} tabIndex={-1} aria-hidden="true"
      className={["choice-native", className].filter(Boolean).join(" ")}
      onInvalid={(event) => { onInvalid?.(event); event.preventDefault(); setInvalid(true); buttons.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus(); }}>
      {children}
    </select>
    <span ref={buttons} className="choice-buttons" role="group" aria-label={props["aria-label"] ?? pickerLabel} aria-describedby={invalid ? titleId + "-error" : undefined}>
      {long ?
        <button className="choice-chip choice-trigger" type="button" aria-haspopup="dialog" aria-label={pickerLabel + ": " + (selectedLabel ?? "Choose")}
          disabled={disabled} onClick={() => { setQuery(""); dialog.current?.showModal(); }}>
          <span>{selectedLabel ?? pickerLabel}</span><span aria-hidden="true" className="choice-trigger-icon">⌕</span>
        </button>
        : options.map(renderOption)}
    </span>
    {invalid && <span id={titleId + "-error"} className="choice-error" role="alert">{pickerLabel}: choose an option to continue.</span>}
    {long && <dialog className="choice-dialog" ref={dialog} aria-labelledby={titleId}
      onClose={() => buttons.current?.querySelector<HTMLButtonElement>("button")?.focus()}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
      <div className="choice-dialog-content">
        <div className="choice-dialog-heading"><h2 id={titleId}>{pickerLabel}</h2>
          <button className="choice-close" type="button" aria-label="Close options" onClick={() => dialog.current?.close()}>×</button>
        </div>
        <input className="choice-search" type="search" autoFocus value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder="Search options…" aria-label={"Search options for " + pickerLabel}
          onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
        <div className="choice-results" role="group" aria-label={pickerLabel + " options"}>
          {results.length ? results.map(renderOption) : <p className="choice-empty" role="status">No matching options.</p>}
        </div>
      </div>
    </dialog>}
  </span>;
}
