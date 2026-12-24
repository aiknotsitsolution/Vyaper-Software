export function shareViaWhatsApp(message) {
  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

export function shareViaEmail(subject, message) {
  const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
  window.location.assign(url);
}

export async function shareViaDevice(title, message) {
  if (!navigator.share) throw new Error("Sharing is not supported");
  await navigator.share({ title, text: message });
}
