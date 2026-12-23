import { auth, db } from "./firebase.js";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";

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

let currentUser = null;
let userData = {};
let ordersData = [];
let previousModalFocus = null;

auth.onAuthStateChanged(async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }

  currentUser = user;
  await loadProfile();
  await loadOrders();
});

async function loadProfile() {
  try {
    const userDoc = await getDoc(doc(db, "users", currentUser.uid));
    userData = userDoc.data() || {};

    const email = currentUser.email || "";
    const name = userData.name || email.split("@")[0] || "Client";
    const phone = userData.phone || "Non renseigné";
    const joinedDate = getDate(userData.createdAt);
    const joined = joinedDate
      ? joinedDate.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })
      : "—";

    setText("profile-avatar", name.trim().charAt(0).toUpperCase() || "C");
    setText("profile-name", name);
    setText("profile-email", email || "Adresse e-mail indisponible");
    setText("profile-phone", phone);
    setText("profile-joined", joined);
    setText("account-welcome", `Ravi de vous revoir, ${name}. Consultez vos achats et gérez votre profil.`);

    document.getElementById("edit-name").value = userData.name || "";
    document.getElementById("edit-phone").value = userData.phone || "";
  } catch (error) {
    console.error("Profile load error:", error);
    showToast("Impossible de charger votre profil.", "error");
  }
}

async function loadOrders() {
  try {
    const ordersQuery = query(
      collection(db, "orders"),
      where("uid", "==", currentUser.uid)
    );
    const snapshot = await getDocs(ordersQuery);

    ordersData = snapshot.docs.map((orderDoc) => ({
      id: orderDoc.id,
      ...orderDoc.data()
    }));
    ordersData.sort((a, b) => getTimestampValue(b.timestamp) - getTimestampValue(a.timestamp));

    renderStats();
    renderOrders();
    setText("orders-last-updated", `Mis à jour à ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`);
  } catch (error) {
    console.error("Orders load error:", error);
    renderEmptyState(
      "Impossible de charger vos commandes",
      "Vérifiez votre connexion, puis actualisez la page.",
      "fa-circle-exclamation"
    );
    showToast("Le chargement des commandes a échoué.", "error");
  }
}

function renderStats() {
  const activeStatuses = new Set(["pending", "processed", "shipped"]);
  const completedOrders = ordersData.filter((order) => order.status === "delivered").length;
  const activeOrders = ordersData.filter((order) => activeStatuses.has(order.status || "pending")).length;
  const confirmedSpend = ordersData
    .filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + getOrderTotal(order), 0);

  setText("stat-total-orders", ordersData.length.toLocaleString("fr-FR"));
  setText("stat-total-spend", formatMoney(confirmedSpend));
  setText("stat-active-orders", activeOrders.toLocaleString("fr-FR"));
  setText("stat-delivered-orders", completedOrders.toLocaleString("fr-FR"));
}

function getVisibleOrders() {
  const searchTerm = (document.getElementById("order-search").value || "").trim().toLocaleLowerCase("fr");
  const selectedStatus = document.getElementById("order-status-filter").value;
  const sortBy = document.getElementById("order-sort").value;
  const filtered = ordersData.filter((order) => {
    const status = order.status || "pending";
    if (selectedStatus !== "all" && status !== selectedStatus) return false;
    if (!searchTerm) return true;

    const itemNames = Array.isArray(order.items)
      ? order.items.map((item) => item?.name || "").join(" ")
      : "";
    const searchable = `${order.id} ${itemNames} ${statusLabels[status] || status} ${paymentLabels[order.payment] || ""}`
      .toLocaleLowerCase("fr");
    return searchable.includes(searchTerm);
  });

  if (sortBy === "oldest") {
    filtered.sort((a, b) => getTimestampValue(a.timestamp) - getTimestampValue(b.timestamp));
  } else if (sortBy === "highest") {
    filtered.sort((a, b) => getOrderTotal(b) - getOrderTotal(a));
  } else if (sortBy === "lowest") {
    filtered.sort((a, b) => getOrderTotal(a) - getOrderTotal(b));
  } else {
    filtered.sort((a, b) => getTimestampValue(b.timestamp) - getTimestampValue(a.timestamp));
  }

  return filtered;
}

function renderOrders() {
  const container = document.getElementById("orders-container");
  const visibleOrders = getVisibleOrders();
  container.replaceChildren();

  setText("order-count", `${ordersData.length} commande${ordersData.length === 1 ? "" : "s"}`);
  setText(
    "orders-result-count",
    ordersData.length
      ? `${visibleOrders.length} commande${visibleOrders.length === 1 ? "" : "s"} affichée${visibleOrders.length === 1 ? "" : "s"}`
      : ""
  );

  if (ordersData.length === 0) {
    renderEmptyState(
      "Aucune commande pour le moment",
      "Vos achats apparaîtront ici dès votre première commande.",
      "fa-bag-shopping",
      { label: "Découvrir la boutique", href: "index.html" }
    );
    return;
  }

  if (visibleOrders.length === 0) {
    renderEmptyState(
      "Aucun résultat",
      "Essayez de modifier votre recherche ou vos filtres.",
      "fa-magnifying-glass"
    );
    const clearButton = createButton("Réinitialiser les filtres", "btn-action btn-view");
    clearButton.addEventListener("click", () => {
      document.getElementById("order-search").value = "";
      document.getElementById("order-status-filter").value = "all";
      renderOrders();
    });
    container.querySelector(".empty-state").appendChild(clearButton);
    return;
  }

  const list = createElement("div", "order-list");
  visibleOrders.forEach((order) => list.appendChild(createOrderCard(order)));
  container.appendChild(list);
}

function createOrderCard(order) {
  const card = createElement("article", "order-card");
  const top = createElement("div", "order-card-top");
  const product = createElement("div", "order-product");
  const items = Array.isArray(order.items) ? order.items.filter((item) => item && typeof item === "object") : [];
  const firstItem = items[0];
  const imageUrl = getSafeImageUrl(firstItem?.imageUrl);

  if (imageUrl) {
    const image = document.createElement("img");
    image.className = "order-product-image";
    image.src = imageUrl;
    image.alt = "";
    image.loading = "lazy";
    product.appendChild(image);
  } else {
    const placeholder = createElement("span", "order-product-placeholder");
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.appendChild(createIcon("fa-image"));
    product.appendChild(placeholder);
  }

  const productCopy = createElement("div", "order-product-copy");
  const productName = createElement("strong", "", firstItem?.name || "Commande");
  const quantity = items.reduce((sum, item) => sum + getItemQuantity(item), 0);
  const productMeta = createElement(
    "span",
    "",
    `${quantity} article${quantity === 1 ? "" : "s"}${items.length > 1 ? ` · ${items.length} références` : ""}`
  );
  productCopy.append(productName, productMeta);
  product.appendChild(productCopy);

  const status = order.status || "pending";
  const statusBadge = createElement(
    "span",
    `status-badge status-${Object.prototype.hasOwnProperty.call(statusLabels, status) ? status : "pending"}`,
    statusLabels[status] || "En cours"
  );
  statusBadge.setAttribute("aria-label", `Statut : ${statusLabels[status] || "En cours"}`);
  top.append(product, statusBadge);

  const meta = createElement("div", "order-card-meta");
  meta.append(
    createOrderMeta("Commande", `#${order.id.slice(-6).toUpperCase()}`),
    createOrderMeta("Date", formatDate(order.timestamp)),
    createOrderMeta("Total", formatMoney(getOrderTotal(order)))
  );

  const footer = createElement("div", "order-card-footer");
  const actions = createElement("div", "action-cell");
  const detailsButton = createActionButton("Détails", "fa-eye", "btn-action btn-view", "view", order.id);
  const reorderButton = createActionButton("Recommander", "fa-rotate-right", "btn-action btn-reorder", "reorder", order.id);
  actions.append(detailsButton, reorderButton);
  footer.appendChild(actions);

  card.append(top, meta, footer);
  return card;
}

function createOrderMeta(label, value) {
  const item = createElement("div", "order-meta-item");
  item.append(createElement("span", "", label), createElement("strong", "", value));
  return item;
}

function createActionButton(label, icon, className, action, orderId) {
  const button = createButton(label, className);
  button.dataset.orderAction = action;
  button.dataset.orderId = orderId;
  button.append(createIcon(icon), document.createTextNode(label));
  return button;
}

function renderEmptyState(title, message, icon, link) {
  const container = document.getElementById("orders-container");
  container.replaceChildren();
  const state = createElement("div", "empty-state");
  state.appendChild(createIcon(icon));
  state.appendChild(createElement("h3", "", title));
  state.appendChild(createElement("p", "", message));
  if (link) {
    const anchor = createElement("a", "", link.label);
    anchor.href = link.href;
    state.appendChild(anchor);
  }
  container.appendChild(state);
}

document.getElementById("orders-container").addEventListener("click", (event) => {
  const button = event.target.closest("[data-order-action]");
  if (!button) return;
  const orderId = button.dataset.orderId;
  if (button.dataset.orderAction === "view") window.viewOrderDetails(orderId);
  if (button.dataset.orderAction === "reorder") window.reorder(orderId);
});

document.getElementById("order-search").addEventListener("input", renderOrders);
document.getElementById("order-status-filter").addEventListener("change", renderOrders);
document.getElementById("order-sort").addEventListener("change", renderOrders);

document.getElementById("refresh-orders-btn").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await loadOrders();
  } finally {
    button.disabled = false;
  }
});

document.getElementById("export-orders-btn").addEventListener("click", exportVisibleOrders);

function exportVisibleOrders() {
  const visibleOrders = getVisibleOrders();
  if (visibleOrders.length === 0) {
    showToast("Aucune commande à exporter.", "error");
    return;
  }

  const rows = [
    ["Référence", "Date", "Articles", "Montant (FCFA)", "Statut", "Paiement"],
    ...visibleOrders.map((order) => [
      order.id,
      formatDate(order.timestamp),
      (Array.isArray(order.items) ? order.items : []).map((item) => item?.name || "Article").join(", "),
      getOrderTotal(order),
      statusLabels[order.status || "pending"] || order.status || "En cours",
      paymentLabels[order.payment] || "Paiement à la livraison"
    ])
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
  const objectUrl = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = `mes-commandes-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  showToast(`${visibleOrders.length} commande${visibleOrders.length === 1 ? "" : "s"} exportée${visibleOrders.length === 1 ? "" : "s"}.`);
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

window.toggleEdit = function () {
  const viewEl = document.getElementById("profile-view");
  const editEl = document.getElementById("profile-edit");
  const opening = !editEl.classList.contains("active");

  if (opening) {
    document.getElementById("edit-name").value = userData.name || "";
    document.getElementById("edit-phone").value = userData.phone || "";
    editEl.classList.add("active");
    viewEl.style.display = "none";
    document.getElementById("edit-name").focus();
  } else {
    editEl.classList.remove("active");
    viewEl.style.display = "block";
  }
};

window.saveProfile = async function () {
  if (!currentUser) return;
  const name = document.getElementById("edit-name").value.trim();
  const phone = document.getElementById("edit-phone").value.trim();

  if (!name && !phone) {
    showToast("Renseignez au moins votre nom ou votre téléphone.", "error");
    return;
  }

  try {
    const updates = { name, phone };
    await setDoc(doc(db, "users", currentUser.uid), updates, { merge: true });
    userData = { ...userData, ...updates };
    showToast("Votre profil a été mis à jour.");
    window.toggleEdit();
    await loadProfile();
  } catch (error) {
    console.error("Profile update error:", error);
    showToast("Impossible de mettre à jour votre profil.", "error");
  }
};

window.reorder = async function (orderId) {
  try {
    const order = ordersData.find((entry) => entry.id === orderId);
    const items = Array.isArray(order?.items) ? order.items.filter((item) => item && typeof item === "object") : [];
    if (items.length === 0) {
      showToast("Cette commande ne contient aucun article à ajouter.", "error");
      return;
    }

    for (const item of items) {
      const cartRef = item.id
        ? doc(db, "users", currentUser.uid, "cart", item.id)
        : doc(collection(db, "users", currentUser.uid, "cart"));
      await setDoc(cartRef, {
        name: item.name || "Article",
        price: Number(item.price) || 0,
        imageUrl: item.imageUrl || "",
        quantity: getItemQuantity(item),
        selectedModel: item.selectedModel || null,
        selectedColor: item.selectedColor || null
      });
    }

    showToast(`${items.length} article${items.length === 1 ? "" : "s"} ajouté${items.length === 1 ? "" : "s"} au panier.`);
  } catch (error) {
    console.error("Reorder error:", error);
    showToast("Impossible d'ajouter cette commande au panier.", "error");
  }
};

window.viewOrderDetails = function (orderId) {
  const order = ordersData.find((entry) => entry.id === orderId);
  if (!order) {
    showToast("Cette commande est introuvable.", "error");
    return;
  }

  setText("modal-order-id", orderId.slice(-6).toUpperCase());
  const modalContent = document.getElementById("modal-content");
  modalContent.replaceChildren();
  const items = Array.isArray(order.items) ? order.items.filter((item) => item && typeof item === "object") : [];

  const trackingBox = createElement("div", "tracking-box");
  trackingBox.append(
    createElement("div", "label", order.trackingNumber ? "Numéro de suivi" : "Référence de commande"),
    createElement("div", "number", order.trackingNumber || order.id)
  );
  modalContent.appendChild(trackingBox);

  const itemsSection = createElement("section", "modal-items-section");
  itemsSection.appendChild(createElement("h3", "modal-section-title", "Articles commandés"));
  if (items.length) {
    items.forEach((item) => itemsSection.appendChild(createModalItem(item)));
  } else {
    itemsSection.appendChild(createElement("p", "modal-muted", "Aucun article détaillé pour cette commande."));
  }
  modalContent.appendChild(itemsSection);

  const infoGrid = createElement("div", "modal-info-grid");
  infoGrid.append(
    createInfoCard("Livraison", [order.name, order.address, order.city, order.phone].filter(Boolean).join("\n") || "Non renseignée"),
    createInfoCard("Récapitulatif", `${paymentLabels[order.payment] || "Paiement à la livraison"}\n${formatMoney(getOrderTotal(order))}`),
    createInfoCard("Statut", statusLabels[order.status || "pending"] || "En cours"),
    createInfoCard("Date de commande", formatDate(order.timestamp))
  );
  modalContent.appendChild(infoGrid);
  modalContent.appendChild(createOrderTimeline(order));

  const modal = document.getElementById("order-modal");
  previousModalFocus = document.activeElement;
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
  modal.querySelector(".modal").focus();
};

function createModalItem(item) {
  const row = createElement("div", "order-item");
  const imageUrl = getSafeImageUrl(item.imageUrl);
  if (imageUrl) {
    const image = document.createElement("img");
    image.src = imageUrl;
    image.alt = "";
    image.loading = "lazy";
    row.appendChild(image);
  } else {
    const placeholder = createElement("span", "order-item-placeholder");
    placeholder.setAttribute("aria-hidden", "true");
    placeholder.appendChild(createIcon("fa-image"));
    row.appendChild(placeholder);
  }

  const info = createElement("div", "order-item-info");
  const name = createElement("div", "order-item-name", `${item.name || "Article"} × ${getItemQuantity(item)}`);
  const variant = [item.selectedModel, item.selectedColor].filter(Boolean).join(" · ");
  if (variant) info.appendChild(createElement("div", "order-item-meta", variant));
  info.append(name, createElement("div", "order-item-price", formatMoney((Number(item.price) || 0) * getItemQuantity(item))));
  row.appendChild(info);
  return row;
}

function createInfoCard(title, value) {
  const card = createElement("div", "modal-info-card");
  card.append(createElement("span", "", title), createElement("strong", "", value));
  return card;
}

function createOrderTimeline(order) {
  const section = createElement("section", "modal-timeline-section");
  section.appendChild(createElement("h3", "modal-section-title", "Suivi de la commande"));
  const timeline = createElement("div", "timeline");
  const status = order.status || "pending";
  const rank = { pending: 0, processed: 1, shipped: 2, delivered: 3 }[status];
  const labels = ["Commande reçue", "En préparation", "Expédiée", "Livrée"];
  labels.forEach((label, index) => {
    const complete = status !== "cancelled" && Number.isInteger(rank) && index <= rank;
    const item = createElement("div", `timeline-item${complete ? " completed" : ""}`);
    const text = createElement("div");
    text.append(
      createElement("div", "timeline-title", label),
      createElement("div", "timeline-date", complete ? (index === 0 ? formatDate(order.timestamp) : "Étape atteinte") : "À venir")
    );
    item.append(
      createElement("span", "timeline-dot"),
      text
    );
    timeline.appendChild(item);
  });
  if (status === "cancelled") {
    section.appendChild(createElement("p", "modal-muted", "Cette commande a été annulée."));
  }
  section.appendChild(timeline);
  return section;
}

window.closeModal = function () {
  const modal = document.getElementById("order-modal");
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
  if (previousModalFocus && typeof previousModalFocus.focus === "function") previousModalFocus.focus();
};

document.addEventListener("click", (event) => {
  if (event.target === document.getElementById("order-modal")) window.closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.getElementById("order-modal").classList.contains("active")) {
    window.closeModal();
  }
});

function createElement(tag, className = "", text = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function createIcon(className) {
  const icon = document.createElement("i");
  icon.className = `fas ${className}`;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function createButton(label, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.setAttribute("aria-label", label);
  return button;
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

function getDate(value) {
  if (!value) return null;
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getTimestampValue(value) {
  return getDate(value)?.getTime() || 0;
}

function formatDate(value) {
  const date = getDate(value);
  return date
    ? date.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })
    : "Date indisponible";
}

function formatMoney(value) {
  const amount = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} FCFA`;
}

function getOrderTotal(order) {
  return Number.isFinite(Number(order.total)) ? Number(order.total) : 0;
}

function getItemQuantity(item) {
  const quantity = Number(item.quantity);
  return Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 1;
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = String(value);
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  const toastMessage = document.getElementById("toast-message");
  toast.className = `toast ${type}`;
  toastMessage.textContent = message;
  const icon = toast.querySelector("i");
  icon.className = type === "success" ? "fas fa-check-circle" : "fas fa-exclamation-circle";
  toast.classList.add("show");
  window.clearTimeout(showToast.timeoutId);
  showToast.timeoutId = window.setTimeout(() => toast.classList.remove("show"), 3000);
}

document.getElementById("order-modal").addEventListener("click", (event) => {
  if (event.target.closest(".modal-close")) window.closeModal();
});
