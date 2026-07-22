import { cx } from "../../lib/cx";

export interface TabItem<T extends string = string> {
  value: T;
  label: string;
  badge?: string | number;
}

interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string>({ items, value, onChange, className }: TabsProps<T>) {
  return (
    <div className={cx("ui-tabs", className)} role="tablist" aria-orientation="horizontal">
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={cx("ui-tab", active && "ui-tab-active")}
            onClick={() => onChange(item.value)}
          >
            <span>{item.label}</span>
            {item.badge != null ? <span className="ui-tab-badge">{item.badge}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
