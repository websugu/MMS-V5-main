import { auth, db } from "./firebase.js";
import {
  collection,
  getDocs,
  query,
  doc,
  getDoc,
  where
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";

const orderIdFromUrl = new URLSearchParams(window.location.search).get("orderId");
const statusLabels = {
  pending: "En attente",
  processed: "En préparation",
  shipped: "Expédiée",
  delivered: "Livrée",
  cancelled: "Annulée"
};
const paymentLabels = {
  "orange-money": "Orange Money",
  wave: "Wave",
  cash: "Paiement à la livraison"
};
const statusSteps = [
  { label: "Commande reçue", icon: "fa-clipboard-check" },
  { label: "En préparation", icon: "fa-box-open" },
  { label: "En livraison", icon: "fa-truck" },
  { label: "Livrée", icon: "fa-house-circle-check" }
];

let currentOrderId = "";
let currentUserId = "";
let toastTimeout;

auth.onAuthStateChanged(async (user) => {
  const accountOrdersButton = document.getElementById("account-orders-btn");
  const refreshOrderButton = document.getElementById("refresh-order-btn");
  if (accountOrdersButton) accountOrdersButton.hidden = !user;
  if (refreshOrderButton) refreshOrderButton.hidden = !user;

  if (user) {
    currentUserId = user.uid;
    if (orderIdFromUrl) {
      await loadOrderById(user.uid, orderIdFromUrl);
    } else {
      await loadLatestOrder(user.uid);
    }
    return;
  }

  currentUserId = "";
  const guestOrder = readGuestOrderConfirmation();
  if (guestOrder && orderIdFromUrl && guestOrder.id === orderIdFromUrl) {
    renderOrder(guestOrder.id, guestOrder.data);
  } else {
    renderError("Cette commande n'est pas disponible dans cette session. Si vous venez de passer commande, revenez à l'onglet de confirmation ou contactez notre équipe.");
  }
});

async function loadOrderById(uid, id, preserveOnError = false) {
  try {
    const orderSnap = await getDoc(doc(db, "orders", id));
    if (orderSnap.exists() && orderSnap.data().uid === uid) {
      renderOrder(orderSnap.id, orderSnap.data());
      return true;
    } else {
      const message = "Nous ne trouvons pas cette commande dans votre compte.";
      if (preserveOnError) showToast(message);
      else renderError(message);
      return false;
    }
  } catch (error) {
    console.error("Order load error:", error);
    const message = "Impossible de charger votre commande pour le moment. Veuillez réessayer.";
    if (preserveOnError) showToast(message);
    else renderError(message);
    return false;
  }
}

async function loadLatestOrder(uid) {
  try {
    const ordersRef = collection(db, "orders");
    const snapshot = await getDocs(query(ordersRef, where("uid", "==", uid)));
    if (snapshot.empty) {
      renderError("Aucune commande n'a encore été trouvée dans votre compte.");
      return;
    }

    const orders = snapshot.docs.map((orderDoc) => ({
      id: orderDoc.id,
      ...orderDoc.data()
    }));
    orders.sort((a, b) => getTimestampValue(b.timestamp) - getTimestampValue(a.timestamp));
    renderOrder(orders[0].id, orders[0]);
  } catch (error) {
    console.error("Latest order load error:", error);
    renderError("Impossible de charger vos commandes pour le moment. Veuillez réessayer.");
  }
}

function readGuestOrderConfirmation() {
  try {
    const storedOrder = sessionStorage.getItem("guestOrderConfirmation");
    if (!storedOrder) return null;

    const confirmation = JSON.parse(storedOrder);
    if (!confirmation || typeof confirmation.id !== "string" || !confirmation.data || typeof confirmation.data !== "object") {
      throw new Error("Stored guest order confirmation has an invalid shape.");
    }
    return confirmation;
  } catch (error) {
    console.error("Could not read guest order confirmation:", error);
    return null;
  }
}

function renderOrder(id, data) {
  currentOrderId = id;
  document.getElementById("order-loading").hidden = true;
  document.getElementById("success-content").hidden = false;
  document.getElementById("order-error").hidden = true;

  setText("order-reference", id);
  setText("order-date", formatDate(data.timestamp));
  setText("customer-name", data.name || "Non renseigné");
  setText("customer-phone", data.phone || "Non renseigné");
  setText("delivery-address", [data.address, data.city].filter(Boolean).join(", ") || "Non renseignée");
  setText("payment-method", paymentLabels[data.payment] || "Paiement à la livraison");

  const total = Number.isFinite(Number(data.total)) ? Number(data.total) : 0;
  setText("order-total", formatMoney(total));
  renderStatus(data.status || "pending");
  renderItems(Array.isArray(data.items) ? data.items : []);
  setupWhatsAppButton(id, data, total);
}

function renderStatus(status) {
  const statusElement = document.getElementById("order-status");
  const statusLabel = statusLabels[status] || "En cours de traitement";
  statusElement.textContent = statusLabel;
  statusElement.className = `status-badge status-${statusLabels[status] ? status : "pending"}`;

  const timeline = document.getElementById("order-timeline");
  const currentStep = {
    pending: 0,
    processed: 1,
    shipped: 2,
    delivered: 3
  }[status];
  const cancelled = status === "cancelled";
  const boundedStep = Number.isInteger(currentStep) ? currentStep : 0;
  timeline.replaceChildren();

  statusSteps.forEach((step, index) => {
    const item = document.createElement("li");
    const state = cancelled ? "upcoming" : index < boundedStep ? "complete" : index === boundedStep ? "current" : "upcoming";
    item.className = `status-step ${state}`;
    if (state === "current") item.setAttribute("aria-current", "step");

    const dot = document.createElement("span");
    dot.className = "status-dot";
    dot.setAttribute("aria-hidden", "true");
    const icon = document.createElement("i");
    icon.className = `fas ${state === "complete" ? "fa-check" : step.icon}`;
    dot.appendChild(icon);

    const label = document.createElement("span");
    label.textContent = step.label;
    item.append(dot, label);
    timeline.appendChild(item);
  });

  document.getElementById("cancelled-note").hidden = !cancelled;
  setText(
    "tracking-message",
    cancelled
      ? "Le statut de cette commande a été mis à jour."
      : status === "delivered"
        ? "Votre commande a été livrée."
        : "Nous vous tiendrons informé de chaque étape."
  );
}

function renderItems(items) {
  const container = document.getElementById("order-items");
  container.replaceChildren();

  let totalQuantity = 0;
  items.forEach((item) => {
    const quantity = Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0
      ? Math.floor(Number(item.quantity))
      : 1;
    const price = Number.isFinite(Number(item.price)) ? Number(item.price) : 0;
    totalQuantity += quantity;

    const row = document.createElement("article");
    row.className = "receipt-item";

    const imageUrl = getSafeImageUrl(item.imageUrl);
    if (imageUrl) {
      const image = document.createElement("img");
      image.className = "receipt-item-image";
      image.src = imageUrl;
      image.alt = "";
      image.loading = "lazy";
      row.appendChild(image);
    } else {
      const placeholder = document.createElement("span");
      placeholder.className = "receipt-item-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      const icon = document.createElement("i");
      icon.className = "fas fa-image";
      placeholder.appendChild(icon);
      row.appendChild(placeholder);
    }

    const info = document.createElement("div");
    info.className = "receipt-item-info";
    const name = document.createElement("h3");
    name.textContent = item.name || "Article";
    const options = [item.selectedModel, item.selectedColor].filter(Boolean).join(" · ");
    const description = document.createElement("p");
    description.textContent = `${options ? `${options} · ` : ""}Quantité : ${quantity}`;
    info.append(name, description);

    const itemPrice = document.createElement("span");
    itemPrice.className = "receipt-item-price";
    itemPrice.textContent = formatMoney(price * quantity);
    row.append(info, itemPrice);
    container.appendChild(row);
  });

  if (items.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "receipt-item-info";
    emptyMessage.textContent = "Aucun article détaillé n'est disponible pour cette commande.";
    container.appendChild(emptyMessage);
  }

  setText("item-count", `${totalQuantity} article${totalQuantity === 1 ? "" : "s"}`);
}

function setupWhatsAppButton(id, data, total) {
  const button = document.getElementById("whatsapp-confirm-btn");
  const paymentLabel = paymentLabels[data.payment] || "Paiement à la livraison";
  const trackingUrl = new URL("success.html", window.location.href);
  trackingUrl.searchParams.set("orderId", id);

  let message = `🛒 *CONFIRMATION DE COMMANDE*\n`;
  message += `━━━━━━━━━━━━━━━━━━━━\n\n`;
  message += `📋 *Commande N°:* ${id}\n`;
  message += `👤 *Client:* ${data.name || "N/A"}\n`;
  message += `📞 *Téléphone:* ${data.phone || "Non fourni"}\n\n`;
  message += `📍 *Adresse de livraison:*\n${data.address || "N/A"}\n${data.city || "N/A"}\n\n`;
  message += `🛍️ *Articles commandés:*\n`;

  if (Array.isArray(data.items)) {
    data.items.forEach((item, index) => {
      const price = Number.isFinite(Number(item.price)) ? Number(item.price) : 0;
      message += `\n${index + 1}. *${item.name || "Article"}*\n`;
      message += `   Quantité: ${item.quantity || 1}\n`;
      message += `   Prix: ${formatMoney(price)}\n`;
      if (item.selectedModel) message += `   Modèle: ${item.selectedModel}\n`;
      if (item.selectedColor) message += `   Couleur: ${item.selectedColor}\n`;
    });
  }

  message += `\n━━━━━━━━━━━━━━━━━━━━\n`;
  message += `💰 *Total:* ${formatMoney(total)}\n`;
  message += `💳 *Paiement:* ${paymentLabel}\n\n`;
  message += `🔗 *Suivi de commande:*\n${trackingUrl.href}\n\n`;
  message += `✅ Veuillez confirmer cette commande.`;

  button.href = `https://wa.me/22370178486?text=${encodeURIComponent(message)}`;
  button.hidden = false;
}

function renderError(message) {
  document.getElementById("order-loading").hidden = true;
  document.getElementById("success-content").hidden = true;
  document.getElementById("order-error").hidden = false;
  setText("order-error-message", message);
  setText("success-title", "Votre confirmation n'est pas disponible");
  setText("success-message", "Nous n'avons pas pu afficher les informations de cette commande.");
}

function getSafeImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value, window.location.href);
    return ["http:", "https:", "file:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function getTimestampValue(timestamp) {
  const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function formatDate(timestamp) {
  const value = getTimestampValue(timestamp);
  return value
    ? new Date(value).toLocaleString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      })
    : "Date indisponible";
}

function formatMoney(value) {
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(value)} FCFA`;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = String(value);
}

function showToast(message) {
  const toast = document.getElementById("success-toast");
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

async function copyOrderReference() {
  if (!currentOrderId) return;
  try {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(currentOrderId);
        showToast("Référence copiée dans le presse-papiers.");
        return;
      } catch (error) {
        console.warn("Clipboard API unavailable; using compatibility copy:", error);
      }
    }

    const input = document.createElement("textarea");
    input.value = currentOrderId;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    const copied = document.execCommand("copy");
    input.remove();
    if (!copied) throw new Error("Clipboard access is unavailable.");
    showToast("Référence copiée dans le presse-papiers.");
  } catch (error) {
    console.error("Could not copy order reference:", error);
    showToast("Impossible de copier la référence. Vous pouvez la sélectionner manuellement.");
  }
}

document.getElementById("copy-order-btn").addEventListener("click", copyOrderReference);
document.getElementById("print-order-btn").addEventListener("click", () => window.print());
document.getElementById("refresh-order-btn").addEventListener("click", async (event) => {
  if (!currentUserId || !currentOrderId) return;
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const refreshed = await loadOrderById(currentUserId, currentOrderId, true);
    if (refreshed) showToast("Le statut de votre commande a été actualisé.");
  } finally {
    button.disabled = false;
  }
});
