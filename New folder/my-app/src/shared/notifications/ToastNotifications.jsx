import {
  Button,
  Text,
  UNSTABLE_Toast as Toast,
  UNSTABLE_ToastContent as ToastContent,
  UNSTABLE_ToastRegion as ToastRegion,
} from "react-aria-components/Toast";
import { X } from "lucide-react";
import { toastQueue } from "./toastQueue";

export default function ToastNotifications() {
  return (
    <ToastRegion queue={toastQueue} aria-label="Notifications" className="app-toast-region">
      {({ toast }) => (
        <Toast toast={toast} className="app-toast">
          <ToastContent className="app-toast-content">
            <Text slot="title">{toast.content.title}</Text>
            {toast.content.description && (
              <Text slot="description">{toast.content.description}</Text>
            )}
          </ToastContent>
          <Button slot="close" aria-label="Dismiss notification" className="app-toast-close">
            <X size={16} />
          </Button>
        </Toast>
      )}
    </ToastRegion>
  );
}
