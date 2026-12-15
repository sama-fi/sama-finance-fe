"use client";

import { useState } from "react";
import { Icon } from "@/components/icons/icon";
import { Drawer, useDrawerDismiss } from "@/components/ui/drawer";
import { Segmented } from "@/components/ui/segmented";
import { cx } from "@/utils/cx";

type Option<T extends string> = { value: T; label: string };
type Props<T extends string> = {
  value: T;
  options: Option<T>[];
  onChange: (v: T) => void;
  label: string;
  className?: string;
};

function Rows<T extends string>({
  value,
  options,
  onChange,
}: Pick<Props<T>, "value" | "options" | "onChange">) {
  const dismiss = useDrawerDismiss();
  return (
    <div role="radiogroup" className="flex flex-col gap-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => {
            onChange(o.value);
            dismiss();
          }}
          className="flex h-13 items-center justify-between rounded-2xl px-4 text-left text-base font-medium transition active:bg-hov aria-checked:bg-s2 aria-checked:font-semibold"
        >
          {o.label}
          {o.value === value && <Icon name="check" size={20} className="text-ac" />}
        </button>
      ))}
    </div>
  );
}

/** A pill showing the current choice that opens a bottom sheet with the options. For phones. */
export function SheetPill<T extends string>({
  value,
  options,
  onChange,
  label,
  prefix,
  className,
}: Props<T> & { prefix?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cx(
          "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-s1 pr-2.5 pl-4 text-sm font-semibold whitespace-nowrap transition active:scale-95",
          className,
        )}
      >
        {prefix && <span className="font-normal text-t2">{prefix}</span>}
        {current}
        <Icon name="chev-down" size={16} className="text-t2" />
      </button>
      {open && (
        <Drawer title={label} onClose={() => setOpen(false)}>
          <Rows value={value} options={options} onChange={onChange} />
        </Drawer>
      )}
    </>
  );
}

/**
 * A choice between a few options. Desktop shows the segmented control; phones show a pill with the current choice
 * that opens a bottom sheet, the way a mobile app does it.
 */
export function ResponsiveSegmented<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <>
      <Segmented
        label={label}
        value={value}
        onChange={onChange}
        options={options}
        className={cx("phone:hidden", className)}
      />
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cx(
          "hidden h-9 items-center gap-1.5 rounded-full bg-s1 pr-2.5 pl-4 text-sm font-semibold transition active:scale-95 phone:inline-flex",
          className,
        )}
      >
        {current}
        <Icon name="chev-down" size={16} className="text-t2" />
      </button>
      {open && (
        <Drawer title={label} onClose={() => setOpen(false)}>
          <Rows value={value} options={options} onChange={onChange} />
        </Drawer>
      )}
    </>
  );
}
