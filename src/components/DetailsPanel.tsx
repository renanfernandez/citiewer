import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function DetailsPanel({
  title,
  category,
  returnFocusTo,
  onClose,
  children,
}: {
  title: string;
  category: string;
  returnFocusTo: HTMLElement | null;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = 0;
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  useEffect(
    () => () => {
      if (returnFocusTo?.isConnected)
        returnFocusTo.focus({ preventScroll: true });
    },
    [returnFocusTo],
  );
  return (
    <section ref={panel} className="place-details" aria-labelledby={id}>
      <header className="details-heading">
        <button
          className="close-button"
          aria-label="Fechar detalhes do local"
          onClick={onClose}
        >
          <X size={19} />
        </button>
        <span className="eyebrow">{category} · SANTA ISABEL</span>
        <h2 id={id} ref={heading} tabIndex={-1}>
          {title}
        </h2>
      </header>
      {children}
    </section>
  );
}
