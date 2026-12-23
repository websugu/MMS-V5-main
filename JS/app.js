import { db, auth } from "./firebase.js";
import {
  collection,
  getDocs,
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";


// Register service worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('SW registered:', reg))
      .catch(err => console.error('SW registration failed:', err));
  });
}

const container = document.getElementById("products-container");
const searchInput = document.getElementById("search-input");
const productCount = document.getElementById("product-count");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const sortSelect = document.getElementById("sort-select");
const favoritesToggle = document.getElementById("favorites-toggle");
const favoritesCount = document.getElementById("favorites-count");
const dealsToggle = document.getElementById("deals-toggle");
const priceRange = document.getElementById("price-range");
const priceRangeValue = document.getElementById("price-range-value");
const loadMoreButton = document.getElementById("load-more-products");
const loadMoreCount = document.getElementById("load-more-count");

let allProducts = [];
let activeCategory = 'all';
let favoritesOnly = false;
let dealsOnly = false;
let favoriteIds = new Set();
let currentFilteredProducts = [];
let visibleProductLimit = 12;

try {
  const savedFavorites = JSON.parse(localStorage.getItem('favoriteProducts') || '[]');
  if (Array.isArray(savedFavorites)) favoriteIds = new Set(savedFavorites.filter(id => typeof id === 'string'));
} catch (error) {
  console.warn('Saved favorites could not be loaded:', error);
}

// Show skeleton loading
function showSkeleton(count = 6) {
  if (!container) return;
  container.innerHTML = "";
  for (let i = 0; i < count; i++) {
    const div = document.createElement("div");
    div.className = "skeleton-card";
    div.innerHTML = `
      <div class="skeleton skeleton-image"></div>
      <div class="skeleton skeleton-text" style="width: 70%;"></div>
      <div class="skeleton skeleton-text short"></div>
      <div class="skeleton-buttons">
        <div class="skeleton skeleton-btn"></div>
        <div class="skeleton skeleton-btn"></div>
      </div>
    `;
    container.appendChild(div);
  }
}

// 🎨 Render products array to DOM
function renderProducts(products) {
  if (!container) return;

  container.innerHTML = "";
  const visibleProducts = products.slice(0, visibleProductLimit);

  if (productCount) {
    productCount.textContent = products.length > 0
      ? `${visibleProducts.length} sur ${products.length} produit${products.length !== 1 ? 's' : ''}`
      : (allProducts.length ? 'Aucun résultat' : '0 produit');
  }
  if (loadMoreCount) loadMoreCount.textContent = products.length > visibleProducts.length
    ? `${visibleProducts.length} produit${visibleProducts.length > 1 ? 's' : ''} affiché${visibleProducts.length > 1 ? 's' : ''}`
    : '';
  if (loadMoreButton) loadMoreButton.hidden = visibleProducts.length >= products.length;

  if (products.length === 0) {
    container.innerHTML = `
      <div class="no-results">
        <i class="fas fa-search"></i>
        <h3>${allProducts.length ? 'Aucun produit trouvé' : 'Aucun produit disponible'}</h3>
        <p>${allProducts.length ? 'Modifie ta recherche ou tes filtres pour voir d’autres produits.' : 'Reviens bientôt pour découvrir la collection.'}</p>
        <button type="button" class="clear-filters-btn" onclick="clearStoreFilters()">Effacer les filtres</button>
      </div>
    `;
    return;
  }

  visibleProducts.forEach(({ id, product }) => {
    const name = product.name || 'Produit';
    const price = Number(product.price) || 0;
    const comparePrice = Number(product.comparePrice);
    const isOnSale = Number.isFinite(comparePrice) && comparePrice > price;
    const hasStockData = product.stock !== undefined && product.stock !== null;
    const isAvailable = !hasStockData || Number(product.stock) > 0;
    const card = document.createElement('article');
    card.className = 'product';

    const imageWrapper = document.createElement('div');
    imageWrapper.className = 'product-image-wrapper';
    const imageLink = document.createElement('a');
    imageLink.className = 'product-image-link';
    imageLink.href = `product.html?id=${encodeURIComponent(id)}`;
    imageLink.setAttribute('aria-label', `Voir ${name}`);
    const image = document.createElement('img');
    image.src = product.imageUrl || '';
    image.alt = name;
    image.loading = 'lazy';
    image.onerror = () => {
      image.onerror = null;
      image.src = 'https://via.placeholder.com/300x300/e2e8f0/94a3b8?text=No+Image';
    };
    imageLink.appendChild(image);
    imageWrapper.appendChild(imageLink);

    if (product.featured) {
      const badge = document.createElement('span');
      badge.className = 'product-badge';
      badge.textContent = 'À la une';
      imageWrapper.appendChild(badge);
    } else if (hasStockData && !isAvailable) {
      const badge = document.createElement('span');
      badge.className = 'product-badge sold-out-badge';
      badge.textContent = 'Épuisé';
      imageWrapper.appendChild(badge);
    }
    if (isOnSale) {
      const dealBadge = document.createElement('span');
      dealBadge.className = 'product-badge deal-badge';
      dealBadge.textContent = 'Promotion';
      imageWrapper.appendChild(dealBadge);
    }

    const favoriteButton = document.createElement('button');
    favoriteButton.type = 'button';
    favoriteButton.className = `favorite-btn${favoriteIds.has(id) ? ' is-favorite' : ''}`;
    favoriteButton.setAttribute('aria-label', favoriteIds.has(id) ? 'Retirer des favoris' : 'Ajouter aux favoris');
    favoriteButton.setAttribute('aria-pressed', String(favoriteIds.has(id)));
    favoriteButton.innerHTML = '<i class="fas fa-heart" aria-hidden="true"></i>';
    favoriteButton.addEventListener('click', () => toggleFavorite(id));
    imageWrapper.appendChild(favoriteButton);

    const info = document.createElement('div');
    info.className = 'product-info';
    const title = document.createElement('a');
    title.className = 'product-title-link';
    title.href = imageLink.href;
    const titleText = document.createElement('h3');
    titleText.textContent = name;
    title.appendChild(titleText);

    const category = document.createElement('span');
    category.className = 'product-category';
    category.textContent = product.category || 'Collection';

    const priceRow = document.createElement('div');
    priceRow.className = 'product-price-row';
    const priceElement = document.createElement('strong');
    priceElement.className = 'product-price';
    priceElement.textContent = `${price.toLocaleString('en-IN')}F`;
    priceRow.appendChild(priceElement);
    if (isOnSale) {
      const oldPrice = document.createElement('span');
      oldPrice.className = 'product-old-price';
      oldPrice.textContent = `${comparePrice.toLocaleString('en-IN')}F`;
      priceRow.appendChild(oldPrice);
    }

    const addButton = document.createElement('button');
    addButton.type = 'button';
    addButton.className = 'btn btn-primary product-add-btn';
    addButton.disabled = !isAvailable;
    addButton.innerHTML = isAvailable
      ? '<i class="fas fa-cart-plus" aria-hidden="true"></i> Ajouter'
      : '<i class="fas fa-ban" aria-hidden="true"></i> Indisponible';
    addButton.addEventListener('click', () => {
      if (isAvailable) window.addToCart(id, name, price, product.imageUrl || '');
    });

    info.append(title, category, priceRow, addButton);
    card.append(imageWrapper, info);
    container.appendChild(card);
  });
}

// 🛍 Load Products
async function loadProducts() {
  try {
    if (!container) {
      console.error("❌ Container not found");
      return;
    }

    showSkeleton(6);

    const querySnapshot = await getDocs(collection(db, "products"));

    if (querySnapshot.empty) {
      allProducts = [];
      renderProducts([]);
      return;
    }

    allProducts = [];
    querySnapshot.forEach((docSnap) => {
      const product = docSnap.data();
      if (product.status !== 'draft') {
        allProducts.push({ id: docSnap.id, product });
      }
    });

    syncPriceRange();
    const activeProductIds = new Set(allProducts.map(({ id }) => id));
    const validFavorites = Array.from(favoriteIds).filter(id => activeProductIds.has(id));
    if (validFavorites.length !== favoriteIds.size) {
      favoriteIds = new Set(validFavorites);
      try {
        localStorage.setItem('favoriteProducts', JSON.stringify(validFavorites));
      } catch (error) {
        console.warn('Stale favorites could not be cleared:', error);
      }
      updateFavoritesControl();
    }
    applyFilters();

  } catch (error) {
    console.error("❌ Error loading products:", error);
    container.innerHTML = '';
    const errorState = document.createElement('div');
    errorState.className = 'no-results';
    const icon = document.createElement('i');
    icon.className = 'fas fa-exclamation-circle';
    icon.style.color = '#ef4444';
    const heading = document.createElement('h3');
    heading.textContent = 'Impossible de charger les produits';
    const detail = document.createElement('p');
    detail.textContent = error.message || 'Une erreur est survenue. Réessaie dans un instant.';
    errorState.append(icon, heading, detail);
    container.appendChild(errorState);
  }
}

// 🔎 Search / Filter
function applyFilters() {
  const term = searchInput ? searchInput.value.trim().toLowerCase() : '';

  let filtered = [...allProducts];

  // Category filter
  if (activeCategory !== 'all') {
    filtered = filtered.filter(({ product }) => product.category === activeCategory);
  }

  // Search filter
  if (term) {
    filtered = filtered.filter(({ product }) => [
      product.name,
      product.category,
      product.description,
      product.sku,
      ...(Array.isArray(product.tags) ? product.tags : [])
    ].some(value => String(value || '').toLowerCase().includes(term)));
  }

  if (favoritesOnly) filtered = filtered.filter(({ id }) => favoriteIds.has(id));
  if (dealsOnly) filtered = filtered.filter(({ product }) => Number(product.comparePrice) > Number(product.price));
  const maxPrice = Number(priceRange?.value);
  if (Number.isFinite(maxPrice)) {
    filtered = filtered.filter(({ product }) => (Number(product.price) || 0) <= maxPrice);
  }

  const sortMode = sortSelect?.value || 'featured';
  filtered.sort((a, b) => {
    if (sortMode === 'price-asc') return (Number(a.product.price) || 0) - (Number(b.product.price) || 0);
    if (sortMode === 'price-desc') return (Number(b.product.price) || 0) - (Number(a.product.price) || 0);
    if (sortMode === 'name-asc') return String(a.product.name || '').localeCompare(String(b.product.name || ''), 'fr');
    const featuredDifference = Number(Boolean(b.product.featured)) - Number(Boolean(a.product.featured));
    return featuredDifference || String(a.product.name || '').localeCompare(String(b.product.name || ''), 'fr');
  });
  currentFilteredProducts = filtered;
  visibleProductLimit = 12;
  renderProducts(filtered);
}

if (searchInput) {
  searchInput.addEventListener("input", applyFilters);
}

// Category chip click handlers
const categoryChips = document.getElementById('category-chips');
if (categoryChips) {
  categoryChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;

    activeCategory = chip.dataset.category || 'all';

    // Update active state
    categoryChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');

    applyFilters();
  });
}

if (sortSelect) sortSelect.addEventListener('change', applyFilters);

function syncPriceRange() {
  if (!priceRange || !allProducts.length) return;
  const highestPrice = Math.max(...allProducts.map(({ product }) => Number(product.price) || 0));
  const max = Math.max(1000, Math.ceil(highestPrice / 1000) * 1000);
  priceRange.max = String(max);
  priceRange.step = String(Math.max(100, Math.round(max / 100)));
  priceRange.value = String(max);
  updatePriceRangeValue();
}

function updatePriceRangeValue() {
  if (priceRange && priceRangeValue) {
    priceRangeValue.textContent = `${Number(priceRange.value).toLocaleString('en-IN')}F`;
  }
}

if (priceRange) priceRange.addEventListener('input', () => {
  updatePriceRangeValue();
  applyFilters();
});

if (dealsToggle) {
  dealsToggle.addEventListener('click', () => {
    dealsOnly = !dealsOnly;
    dealsToggle.classList.toggle('active', dealsOnly);
    dealsToggle.setAttribute('aria-pressed', String(dealsOnly));
    applyFilters();
  });
}

if (loadMoreButton) {
  loadMoreButton.addEventListener('click', () => {
    visibleProductLimit += 12;
    renderProducts(currentFilteredProducts);
  });
}

function updateFavoritesControl() {
  if (favoritesCount) favoritesCount.textContent = favoriteIds.size ? String(favoriteIds.size) : '';
  if (favoritesToggle) {
    favoritesToggle.classList.toggle('active', favoritesOnly);
    favoritesToggle.setAttribute('aria-pressed', String(favoritesOnly));
  }
}

function toggleFavorite(id) {
  if (favoriteIds.has(id)) favoriteIds.delete(id);
  else favoriteIds.add(id);
  let storageFailed = false;
  try {
    localStorage.setItem('favoriteProducts', JSON.stringify(Array.from(favoriteIds)));
  } catch (error) {
    console.error('Favorites could not be saved:', error);
    storageFailed = true;
  }
  updateFavoritesControl();
  applyFilters();
  showToast(storageFailed
    ? 'Favori modifié pour cette session seulement'
    : favoriteIds.has(id) ? 'Ajouté aux favoris' : 'Retiré des favoris');
}

if (favoritesToggle) {
  favoritesToggle.addEventListener('click', () => {
    favoritesOnly = !favoritesOnly;
    updateFavoritesControl();
    applyFilters();
  });
}
updateFavoritesControl();

window.clearStoreFilters = function() {
  if (searchInput) searchInput.value = '';
  if (sortSelect) sortSelect.value = 'featured';
  if (priceRange) {
    priceRange.value = priceRange.max;
    updatePriceRangeValue();
  }
  activeCategory = 'all';
  favoritesOnly = false;
  dealsOnly = false;
  if (dealsToggle) {
    dealsToggle.classList.remove('active');
    dealsToggle.setAttribute('aria-pressed', 'false');
  }
  if (categoryChips) {
    categoryChips.querySelectorAll('.chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.category === 'all');
    });
  }
  updateFavoritesControl();
  applyFilters();
};

document.addEventListener('keydown', (event) => {
  const activeElement = document.activeElement;
  const isTyping = activeElement && (
    activeElement.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeElement.tagName)
  );
  if ((event.key === '/' || (event.ctrlKey && event.key.toLowerCase() === 'k')) && !isTyping) {
    event.preventDefault();
    searchInput?.focus();
  } else if (event.key === 'Escape' && activeElement === searchInput && searchInput.value) {
    searchInput.value = '';
    applyFilters();
  }
});

// Toast notification
function showToast(message) {
  if (!toast || !toastMessage) return;
  toastMessage.textContent = message;
  toast.classList.add("show");
  setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// 🛒 ADD TO CART FUNCTION
window.addToCart = async function (id, name, price, imageUrl, selectedModel = null, selectedColor = null) {
  try {
    const user = auth.currentUser;

    if (!user) {
      // Guest cart in localStorage
      let guestCart = JSON.parse(localStorage.getItem("guestCart") || "[]");
      const existingIndex = guestCart.findIndex(item =>
        item.id === id && item.selectedModel === selectedModel && item.selectedColor === selectedColor
      );

      if (existingIndex >= 0) {
        guestCart[existingIndex].quantity += 1;
      } else {
        guestCart.push({ id, name, price, imageUrl, quantity: 1, selectedModel, selectedColor });
      }

      localStorage.setItem("guestCart", JSON.stringify(guestCart));
      showToast(`${name} ajouté au panier!`);
      updateGuestCartBadge();
      return;
    }

    const cartRef = doc(db, "users", user.uid, "cart", id);
    const cartSnap = await getDoc(cartRef);

    if (cartSnap.exists()) {
      const data = cartSnap.data();
      await setDoc(cartRef, {
        ...data,
        quantity: data.quantity + 1
      });
    } else {
      await setDoc(cartRef, {
        name,
        price,
        imageUrl,
        quantity: 1
      });
    }

    const badge = document.getElementById('nav-cart-badge');
    if (badge) {
      badge.textContent = String((Number(badge.textContent) || 0) + 1);
      badge.style.display = 'inline-block';
    }
    showToast(`${name} ajouté au panier!`);

  } catch (error) {
    console.error("Cart Error:", error);
    showToast("Error adding to cart");
  }
};

// Update guest cart badge in navbar (if present)
window.updateGuestCartBadge = function () {
  const badge = document.querySelector('.nav-badge');
  if (!badge) return;
  const guestCart = JSON.parse(localStorage.getItem("guestCart") || "[]");
  const totalItems = guestCart.reduce((sum, item) => sum + item.quantity, 0);
  if (totalItems > 0) {
    badge.textContent = totalItems;
    badge.style.display = 'inline-block';
  } else {
    badge.style.display = 'none';
  }
};

// 🚀 Track visitors for admin analytics (count only)
async function trackIndexVisit() {
  try {
    // Count each index page view (no session de-dup)


    // Generate doc id
    const id = (crypto.randomUUID && crypto.randomUUID()) ? crypto.randomUUID() : String(Date.now());

    await setDoc(doc(collection(db, 'visits'), id), {
      id,
      page: 'index',
      timestamp: new Date().toISOString(),
      url: window.location.href
    }, { merge: false });

  } catch (e) {
    console.warn('Visit tracking failed', e);
  }
}

// 🚀 Run after load
loadProducts();
trackIndexVisit();



