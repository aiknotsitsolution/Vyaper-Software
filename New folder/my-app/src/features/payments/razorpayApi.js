import { apiRequest } from "@/shared/api/apiClient";

export function createRazorpayOrder(order) {
  return apiRequest("payments/razorpay/order", { method: "POST", body: order });
}

export function verifyRazorpayPayment(payment) {
  return apiRequest("payments/razorpay/verify", { method: "POST", body: payment });
}

export function loadRazorpayCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Razorpay Checkout could not be loaded."));
    document.body.appendChild(script);
  });
}

export async function payWithRazorpay({ order, amount, partyName, invoiceNumber, onSuccess }) {
  await loadRazorpayCheckout();
  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Vyapar",
      description: `Sale Invoice #${invoiceNumber}`,
      order_id: order.id,
      prefill: { name: partyName },
      handler: async (payment) => {
        try {
          await onSuccess(payment);
          resolve(payment);
        } catch (error) {
          reject(error);
        }
      },
      modal: {
        ondismiss: () => reject(new Error("Razorpay checkout was closed before payment completed.")),
      },
      theme: { color: "#2f80ed" },
    });
    checkout.on("payment.failed", (response) => {
      reject(new Error(response?.error?.description || "Razorpay payment failed."));
    });
    checkout.open();
  });
}
