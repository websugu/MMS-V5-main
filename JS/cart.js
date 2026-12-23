import { auth, db } from "./firebase.js";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  deleteDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";

const container = document.getElementById("cart-container");
const summaryContainer = document.getElementById("order-summary");
const cartCount = document.getElementById("cart-count");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const mobileActionBar = document.getElementById("mobile-action-bar");
const mobileCartTotal = document.getElementById("mobile-cart-total");
const mobileCartCount = document.getElementById("mobile-cart-count");
let isGuestCart = true;
let currentCartItems = [];

function escapeHtml(value) {
  const escaped = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(value ?? '').replace(/[&<>"']/g, character => escaped[character]);
}

function formatPrice(value) {
  return (Number(value) || 0).toLocaleString('en-IN');
}

function getFavorites() {
  try {
    const stored = JSON.parse(localStorage.getItem('favoriteProducts') || '[]');
    return new Set(Array.isArray(stored) ? stored.filter(value => typeof value === 'string') : []);
  } catch (error) {
    console.warn('Saved favorites could not be loaded:', error);
    return new Set();
  }
}

// Toast
function showToast(message) {
  if (!toast || !toastMessage) return;
  toastMessage.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

// Skeleton
function showSkeleton() {
  if (!container || !summaryContainer) return;
  container.innerHTML = `
    <div class="skeleton-item">
      <div class="skeleton skeleton-img"></div>
      <div class="skeleton-lines">
        <div class="skeleton skeleton-line" style="width: 60%;"></div>
        <div class="skeleton skeleton-line short"></div>
        <div class="skeleton skeleton-line" style="width: 40%;"></div>
      </div>
    </div>
    <div class="skeleton-item">
      <div class="skeleton skeleton-img"></div>
      <div class="skeleton-lines">
        <div class="skeleton skeleton-line" style="width: 60%;"></div>
        <div class="skeleton skeleton-line short"></div>
        <div class="skeleton skeleton-line" style="width: 40%;"></div>
      </div>
    </div>
  `;
  summaryContainer.innerHTML = `
    <div class="skeleton-summary">
      <div class="skeleton skeleton-line" style="width: 50%;"></div>
      <div class="skeleton skeleton-line" style="width: 100%;"></div>
      <div class="skeleton skeleton-line" style="width: 100%;"></div>
      <div class="skeleton skeleton-line" style="width: 100%;"></div>
      <div class="skeleton skeleton-line" style="width: 60%; margin-top: auto;"></div>
    </div>
  `;
}

auth.onAuthStateChanged(async (user) => {
  showSkeleton();
  isGuestCart = !user;
  try {
    if (user) {
      await loadCart(user.uid);
    } else {
      await loadGuestCart();
    }
  } catch (error) {
    console.error("Cart loading error:", error);
    renderCartError();
  }
});

async function loadCart(uid) {
  const cartRef = collection(db, "users", uid, "cart");
  const snapshot = await getDocs(cartRef);

  container.innerHTML = "";

  let totalPrice = 0;
  let totalItems = 0;
  const items = [];

  snapshot.forEach((docSnap) => {
    const item = docSnap.data();
    const id = docSnap.id;
    totalPrice += (Number(item.price) || 0) * (Number(item.quantity) || 1);
    totalItems += Number(item.quantity) || 1;
    items.push({ ...item, id });
  });

  if (items.length === 0) {
    renderEmptyCart();
    summaryContainer.innerHTML = "";
    currentCartItems = [];
    updateCartStatus(0, 0, false);
    return;
  }

  currentCartItems = items;
  renderItems(items, false);
  renderSummary(totalPrice, totalItems, false);
}

async function loadGuestCart() {
  const guestCart = JSON.parse(localStorage.getItem("guestCart") || "[]");
  if (!Array.isArray(guestCart)) throw new Error("Le panier enregistré est invalide.");

  container.innerHTML = "";

  let totalPrice = 0;
  let totalItems = 0;

  guestCart.forEach((item) => {
    totalPrice += (Number(item.price) || 0) * (Number(item.quantity) || 1);
    totalItems += Number(item.quantity) || 1;
  });

  if (guestCart.length === 0) {
    renderEmptyCart();
    summaryContainer.innerHTML = "";
    currentCartItems = [];
    updateCartStatus(0, 0, false);
    return;
  }

  currentCartItems = guestCart;
  renderItems(guestCart, true);
  renderSummary(totalPrice, totalItems, true);
}

function renderItems(items, isGuest) {
  const favorites = getFavorites();
  container.innerHTML = "";
  items.forEach((item, index) => {
    const id = String(item.id || '');
    const quantity = Math.max(1, Number(item.quantity) || 1);
    const price = Number(item.price) || 0;
    const itemTotal = price * quantity;
    const productUrl = `product.html?id=${encodeURIComponent(id)}`;
    const variantHtml = [
      item.selectedModel ? `<span>Modèle : ${escapeHtml(item.selectedModel)}</span>` : '',
      item.selectedColor ? `<span>Couleur : ${escapeHtml(item.selectedColor)}</span>` : ''
    ].filter(Boolean).join('');
    const actionAttributes = isGuest ? `data-index="${index}"` : `data-id="${escapeHtml(id)}"`;
    const div = document.createElement("article");
    div.className = "cart-item";
    div.innerHTML = `
      <a class="cart-item-image" href="${productUrl}" aria-label="Voir ${escapeHtml(item.name || 'ce produit')}">
        <img src="${escapeHtml(item.imageUrl || '')}" alt="${escapeHtml(item.name || 'Produit')}" loading="lazy"
          onerror="this.src='https://via.placeholder.com/100x100/e2e8f0/94a3b8?text=No+Image'">
      </a>
      <div class="cart-item-info">
        <a href="${productUrl}" class="cart-item-name">${escapeHtml(item.name || 'Produit')}</a>
        ${variantHtml ? `<div class="cart-item-variant">${variantHtml}</div>` : ''}
        <div class="cart-item-price">${formatPrice(price)}F <span>par article</span></div>
        <div class="qty-stepper" aria-label="Quantité">
          <button class="qty-btn" type="button" data-action="decrease" ${actionAttributes}
            aria-label="Diminuer la quantité" ${quantity <= 1 ? 'disabled' : ''}><i class="fas fa-minus"></i></button>
          <output class="qty-value">${quantity}</output>
          <button class="qty-btn" type="button" data-action="increase" ${actionAttributes}
            aria-label="Augmenter la quantité"><i class="fas fa-plus"></i></button>
        </div>
      </div>
      <div class="cart-item-actions">
        <strong class="cart-item-subtotal">${formatPrice(itemTotal)}F</strong>
        <div class="cart-item-tools">
          <button class="favorite-btn ${favorites.has(id) ? 'active' : ''}" type="button"
            data-action="favorite" data-product-id="${escapeHtml(id)}"
            aria-label="${favorites.has(id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}"
            aria-pressed="${favorites.has(id)}" title="Favoris">
            <i class="${favorites.has(id) ? 'fas' : 'far'} fa-heart" aria-hidden="true"></i>
          </button>
          <button class="remove-btn" type="button" data-action="remove" ${actionAttributes}
            aria-label="Retirer ${escapeHtml(item.name || 'ce produit')} du panier" title="Retirer du panier">
            <i class="fas fa-trash-alt" aria-hidden="true"></i>
          </button>
        </div>
      </div>
    `;
    container.appendChild(div);
  });
}

function updateCartStatus(totalPrice, totalItems, hasItems) {
  if (cartCount) {
    cartCount.textContent = `${totalItems} article${totalItems !== 1 ? 's' : ''}`;
  }
  if (mobileCartTotal) mobileCartTotal.textContent = `${formatPrice(totalPrice)}F`;
  if (mobileCartCount) mobileCartCount.textContent = `${totalItems} article${totalItems !== 1 ? 's' : ''}`;
  const badge = document.getElementById('nav-cart-badge');
  if (badge) {
    badge.textContent = String(totalItems);
    badge.style.display = totalItems > 0 ? 'inline-block' : 'none';
  }
  if (mobileActionBar) {
    mobileActionBar.hidden = !hasItems;
    mobileActionBar.setAttribute('aria-hidden', String(!hasItems));
  }
}

function renderSummary(totalPrice, totalItems, isGuest) {
  if (!summaryContainer) return;

  const loginPrompt = isGuest ? `
    <div class="guest-notice">
      <i class="fas fa-cloud"></i>
      <span>Panier invité enregistré sur cet appareil. <a href="login.html">Connectez-vous</a> pour retrouver votre compte.</span>
    </div>
  ` : '';

  summaryContainer.innerHTML = `
    <div class="order-summary">
      <h2><i class="fas fa-receipt"></i> Récapitulatif</h2>
      ${loginPrompt}
      <div class="summary-row">
        <span>Sous-total (${totalItems} article${totalItems !== 1 ? 's' : ''})</span>
        <span>${formatPrice(totalPrice)}F</span>
      </div>
      <div class="summary-row">
        <span>Expédition</span>
        <span class="shipping-free">Gratuit</span>
      </div>
      <div class="summary-row total">
        <span>Total</span>
        <span>${formatPrice(totalPrice)}F</span>
      </div>
      <button class="checkout-btn" id="checkout-desktop-btn" type="button">
        <i class="fas fa-lock"></i> Passer à la commande
      </button>
      <a href="index.html" class="continue-shopping">
        <i class="fas fa-arrow-left"></i> Continuer vos achats
      </a>
      <div class="summary-actions">
        <button class="summary-secondary-btn" id="share-cart-btn" type="button">
          <i class="fas fa-share-nodes"></i> Partager le panier
        </button>
        <button class="summary-secondary-btn danger" id="clear-cart-btn" type="button">
          <i class="fas fa-trash-can"></i> Vider le panier
        </button>
      </div>
    </div>
  `;
  updateCartStatus(totalPrice, totalItems, true);
}

function renderEmptyCart() {
  if (!container) return;
  container.innerHTML = `
    <div class="empty-cart">
      <i class="fas fa-shopping-cart"></i>
      <h2>Votre panier est vide.</h2>
      <p>Explorez la boutique et ajoutez vos articles préférés. Ils apparaîtront ici.</p>
      <a href="index.html" class="btn">
       <i class="fas fa-store"></i> Découvrir la boutique
      </a>
    </div>
  `;
}

function renderCartError() {
  if (container) {
    container.innerHTML = `
      <div class="cart-error">
        <i class="fas fa-circle-exclamation"></i>
        <h2>Impossible de charger votre panier</h2>
        <p>Vérifiez votre connexion puis actualisez la page.</p>
      </div>
    `;
  }
  if (summaryContainer) summaryContainer.innerHTML = "";
  updateCartStatus(0, 0, false);
}

container?.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;

  if (action === 'favorite') {
    toggleCartFavorite(button);
    return;
  }
  if (action === 'increase' || action === 'decrease') {
    const change = action === 'increase' ? 1 : -1;
    if (isGuestCart) window.updateGuestQty(Number(button.dataset.index), change);
    else window.updateQty(button.dataset.id, change);
    return;
  }
  if (action === 'remove') {
    if (isGuestCart) window.removeGuestItem(Number(button.dataset.index));
    else window.removeItem(button.dataset.id);
  }
});

summaryContainer?.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'checkout-desktop-btn') window.checkout();
  if (button.id === 'share-cart-btn') shareCart();
  if (button.id === 'clear-cart-btn') window.clearCart();
});

function toggleCartFavorite(button) {
  const id = button.dataset.productId;
  if (!id) return;
  const favorites = getFavorites();
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);

  try {
    localStorage.setItem('favoriteProducts', JSON.stringify(Array.from(favorites)));
    const isFavorite = favorites.has(id);
    button.classList.toggle('active', isFavorite);
    button.setAttribute('aria-pressed', String(isFavorite));
    button.setAttribute('aria-label', isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris');
    const icon = button.querySelector('i');
    if (icon) icon.className = `${isFavorite ? 'fas' : 'far'} fa-heart`;
    container.querySelectorAll('.favorite-btn').forEach((favoriteButton) => {
      if (favoriteButton.dataset.productId !== id) return;
      favoriteButton.classList.toggle('active', isFavorite);
      favoriteButton.setAttribute('aria-pressed', String(isFavorite));
      favoriteButton.setAttribute('aria-label', isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris');
      const favoriteIcon = favoriteButton.querySelector('i');
      if (favoriteIcon) favoriteIcon.className = `${isFavorite ? 'fas' : 'far'} fa-heart`;
    });
    showToast(isFavorite ? 'Ajouté aux favoris' : 'Retiré des favoris');
  } catch (error) {
    console.error('Favorites could not be saved:', error);
    showToast('Impossible de sauvegarder les favoris');
  }
}

async function shareCart() {
  const total = currentCartItems.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 1),
    0
  );
  const lines = currentCartItems.map(item =>
    `- ${item.name || 'Produit'}${item.selectedModel ? ` (${item.selectedModel})` : ''}${item.selectedColor ? ` - ${item.selectedColor}` : ''} x ${Number(item.quantity) || 1}`
  );
  const shareData = {
    title: 'Mon panier',
    text: `Ma sélection sur la boutique :\n${lines.join('\n')}\n\nTotal : ${formatPrice(total)}F`,
    url: window.location.href
  };

  if (navigator.share) {
    try {
      await navigator.share(shareData);
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Cart sharing failed:', error);
        showToast('Le partage du panier a échoué');
      }
    }
    return;
  }

  try {
    await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
    showToast('Récapitulatif du panier copié');
  } catch (error) {
    console.error('Could not copy cart summary:', error);
    showToast('Le partage est indisponible sur cet appareil');
  }
}

// Update quantity (authenticated user)
window.updateQty = async function(id, change) {
  try {
    const user = auth.currentUser;
    if (!user || !id) return;

    const cartRef = doc(db, "users", user.uid, "cart", id);
    const cartSnap = await getDoc(cartRef);
    if (!cartSnap.exists()) {
      await loadCart(user.uid);
      return;
    }

    const currentQty = Number(cartSnap.data().quantity) || 1;
    const newQty = Math.max(1, currentQty + change);
    if (newQty === currentQty) return;

    await updateDoc(cartRef, { quantity: newQty });
    showToast("Quantité mise à jour");
    await loadCart(user.uid);
  } catch (error) {
    console.error("Could not update cart quantity:", error);
    showToast("Impossible de modifier la quantité");
  }
};

// Remove item (authenticated user)
window.removeItem = async function(id) {
  try {
    const user = auth.currentUser;
    if (!user || !id) return;
    await deleteDoc(doc(db, "users", user.uid, "cart", id));
    showToast("Article retiré du panier");
    await loadCart(user.uid);
  } catch (error) {
    console.error("Could not remove cart item:", error);
    showToast("Impossible de retirer cet article");
  }
};

// Update quantity (guest)
window.updateGuestQty = function(index, change) {
  try {
    const guestCart = JSON.parse(localStorage.getItem("guestCart") || "[]");
    if (!Array.isArray(guestCart) || !guestCart[index]) return;

    const newQty = Math.max(1, (Number(guestCart[index].quantity) || 1) + change);
    if (newQty === guestCart[index].quantity) return;
    guestCart[index].quantity = newQty;
    localStorage.setItem("guestCart", JSON.stringify(guestCart));
    showToast("Quantité mise à jour");
    loadGuestCart();
  } catch (error) {
    console.error("Could not update guest cart quantity:", error);
    showToast("Impossible de modifier la quantité");
  }
};

// Remove item (guest)
window.removeGuestItem = function(index) {
  try {
    const guestCart = JSON.parse(localStorage.getItem("guestCart") || "[]");
    if (!Array.isArray(guestCart) || !guestCart[index]) return;
    guestCart.splice(index, 1);
    localStorage.setItem("guestCart", JSON.stringify(guestCart));
    showToast("Article retiré du panier");
    loadGuestCart();
  } catch (error) {
    console.error("Could not remove guest cart item:", error);
    showToast("Impossible de retirer cet article");
  }
};

window.clearCart = async function() {
  if (!currentCartItems.length || !window.confirm("Voulez-vous vraiment vider le panier ?")) return;
  try {
    if (isGuestCart) {
      localStorage.removeItem("guestCart");
      currentCartItems = [];
      await loadGuestCart();
    } else {
      const user = auth.currentUser;
      if (!user) return;
      const snapshot = await getDocs(collection(db, "users", user.uid, "cart"));
      await Promise.all(snapshot.docs.map(cartDoc => deleteDoc(cartDoc.ref)));
      currentCartItems = [];
      await loadCart(user.uid);
    }
    showToast("Votre panier a été vidé");
  } catch (error) {
    console.error("Could not clear cart:", error);
    showToast("Impossible de vider le panier");
  }
};

// Checkout
window.checkout = function() {
  window.location.href = "checkout.html";
};

