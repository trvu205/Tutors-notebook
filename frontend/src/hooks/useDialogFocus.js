import { useEffect, useRef } from "react";

const dialogs = [];
let unlockedOverflow = "";
const focusableSelector = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe, [tabindex]:not([tabindex="-1"])';

export function useDialogFocus(onClose) {
  const dialogRef = useRef(null);
  const openerRef = useRef(document.activeElement);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = openerRef.current;
    if (!dialog) return;
    if (!dialogs.length) unlockedOverflow = document.body.style.overflow;
    dialogs.push(dialog);
    document.body.style.overflow = "hidden";
    const controls = () => [...dialog.querySelectorAll(focusableSelector)].filter((el) => el.getClientRects().length && !el.matches(":disabled"));
    const focusFirst = () => (controls()[0] || dialog).focus();
    if (!dialog.contains(document.activeElement)) focusFirst();
    const onKey = (event) => {
      if (dialogs.at(-1) !== dialog) return;
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeRef.current(); }
      if (event.key !== "Tab") return;
      const items = controls();
      const index = items.indexOf(document.activeElement);
      if (!items.length) { event.preventDefault(); dialog.focus(); }
      else if (event.shiftKey && index <= 0) { event.preventDefault(); items.at(-1).focus(); }
      else if (!event.shiftKey && (index < 0 || index === items.length - 1)) { event.preventDefault(); items[0].focus(); }
    };
    const onFocus = (event) => { if (dialogs.at(-1) === dialog && !dialog.contains(event.target)) focusFirst(); };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("focusin", onFocus);
    return () => {
      dialogs.splice(dialogs.indexOf(dialog), 1);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("focusin", onFocus);
      if (!dialogs.length) document.body.style.overflow = unlockedOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  return dialogRef;
}
