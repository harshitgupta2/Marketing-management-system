import { useEffect, useRef } from "react";

export function Modal({ title, children, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    dialogRef.current?.focus();
    function onKey(event) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button type="button" className="absolute inset-0 bg-[#0b1020]/50" aria-label="Close dialog" onClick={onClose} />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="relative z-10 w-full max-w-lg rounded-xl border border-line bg-card p-6"
      >
        <h2 id="dialog-title" className="font-serif text-2xl text-ink">
          {title}
        </h2>
        <div className="mt-3 text-sm text-muted">{children}</div>
      </div>
    </div>
  );
}
