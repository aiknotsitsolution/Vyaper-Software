import { useCallback, useRef, useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";

export function useConfirmDialog() {
  const [request, setRequest] = useState(null);
  const resolveRequest = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    resolveRequest.current = resolve;
    setRequest({
      title: options.title || "Confirm action",
      message: options.message || "Are you sure you want to continue?",
      confirmLabel: options.confirmLabel || "Continue",
      cancelLabel: options.cancelLabel || "Cancel",
      destructive: Boolean(options.destructive),
    });
  }), []);

  const resolve = useCallback((accepted) => {
    resolveRequest.current?.(accepted);
    resolveRequest.current = null;
    setRequest(null);
  }, []);

  return {
    confirm,
    isOpen: Boolean(request),
    dialog: <ConfirmDialog request={request} onResolve={resolve} />,
  };
}
