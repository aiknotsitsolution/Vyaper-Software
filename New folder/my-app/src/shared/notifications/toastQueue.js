import { UNSTABLE_ToastQueue as ToastQueue } from "react-aria-components/Toast";

export const toastQueue = new ToastQueue();

export function notify(title, description) {
  return toastQueue.add(
    { title, description },
    { timeout: 5000 },
  );
}
