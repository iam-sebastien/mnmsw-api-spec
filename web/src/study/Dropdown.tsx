import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

export interface DropdownOption {
  value: string;
  label: string;
  count?: number;
}

/**
 * A list to choose one thing from, with a search box when the list is long. Arrow keys move, Enter picks, Escape closes and
 * gives the focus back to the button. It is a button and a listbox rather than a native select so the list can show a count
 * beside each name and be searched.
 */
export function Dropdown({ label, options, value, searchable = false, onPick }: {
  label: string;
  options: DropdownOption[];
  value: string;
  searchable?: boolean;
  onPick: (value: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = needle ? options.filter((option) => option.value && option.label.toLowerCase().includes(needle)) : options;
  const selected = options.find((option) => option.value === value) ?? options[0]!;

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", dismiss);
    (searchable ? search.current : list.current)?.focus();
    return () => document.removeEventListener("mousedown", dismiss);
  }, [open, searchable]);

  useEffect(() => {
    if (!open) return;
    const current = list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (typeof current?.scrollIntoView === "function") current.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  const openMenu = () => {
    setQuery("");
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
    setOpen(true);
  };

  const closeMenu = () => {
    setOpen(false);
    button.current?.focus();
  };

  const pick = (option: DropdownOption | undefined) => {
    if (!option) return;
    closeMenu();
    if (option.value !== value) onPick(option.value);
  };

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === "ArrowDown") {
      setActive((index) => Math.min(index + 1, shown.length - 1));
    } else if (event.key === "ArrowUp") {
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      pick(shown[active]);
    } else if (event.key === "Escape") {
      closeMenu();
    } else {
      return;
    }
    event.preventDefault();
  };

  return (
    <div className="cat-dd" ref={root}>
      <button
        ref={button}
        type="button"
        className="cat-dd-button"
        data-set={value ? "true" : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selected.label}`}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={(event) => {
          if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            openMenu();
          }
        }}
      >
        <span className="cat-dd-value">{selected.label}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="cat-dd-menu">
          {searchable && (
            <input
              ref={search}
              className="cat-dd-search"
              type="search"
              placeholder={`Search ${label.toLowerCase()}`}
              aria-label={`Search ${label.toLowerCase()}`}
              aria-controls={`${id}-list`}
              aria-activedescendant={shown[active] ? `${id}-${active}` : undefined}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
            />
          )}
          <div
            ref={list}
            id={`${id}-list`}
            className="cat-dd-list"
            role="listbox"
            aria-label={label}
            tabIndex={searchable ? -1 : 0}
            aria-activedescendant={!searchable && shown[active] ? `${id}-${active}` : undefined}
            onKeyDown={searchable ? undefined : onKeyDown}
          >
            {shown.map((option, index) => (
              <button
                key={option.value || "all"}
                id={`${id}-${index}`}
                type="button"
                tabIndex={-1}
                data-index={index}
                role="option"
                aria-label={option.count !== undefined ? `${option.label} ${option.count}` : option.label}
                aria-selected={option.value === value}
                data-active={index === active ? "true" : undefined}
                className="cat-dd-opt"
                onMouseEnter={() => setActive(index)}
                onClick={() => pick(option)}
              >
                <span>{option.label}</span>
                {option.count !== undefined && <span className="cat-dd-count">{option.count}</span>}
              </button>
            ))}
            {shown.length === 0 && <div className="cat-dd-none">No match</div>}
          </div>
        </div>
      )}
    </div>
  );
}
