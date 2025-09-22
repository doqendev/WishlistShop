(function() {
  function getStoreKey() { return 'shopify:wishlist'; }
  function load() { try { return JSON.parse(localStorage.getItem(getStoreKey())||'[]'); } catch { return []; } }
  function save(items) { localStorage.setItem(getStoreKey(), JSON.stringify(items)); }
  function toggle(productId, variantId) {
    const items = load();
    const idx = items.findIndex(i => i.productId===productId && i.variantId===variantId);
    if (idx>=0) { items.splice(idx,1); } else { items.push({productId, variantId, date: new Date().toISOString().slice(0,10)}); }
    save(items);
    renderDrawer();
  }
  function renderDrawer() {
    const list = document.getElementById('wishlist-items');
    if (!list) return;
    const items = load();
    list.innerHTML = items.map(i => `<li><a href="/products/${i.productId}">Product ${i.productId}</a> <small>${i.variantId||''}</small></li>`).join('');
  }
  document.addEventListener('click', function(e) {
    const btn = e.target.closest('.wishlist-button');
    if (!btn) return;
    e.preventDefault();
    toggle(btn.dataset.productId, btn.dataset.variantId);
  });
  document.addEventListener('DOMContentLoaded', renderDrawer);
})();