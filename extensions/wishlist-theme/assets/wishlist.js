(function () {
  const proxyBase = '/apps/wishlist';

  async function add(productGid, variantGid) {
    return fetch(`${proxyBase}/items`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ productGid, variantGid }),
      credentials: 'include'
    }).then(r => r.json());
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.wishlist-button');
    if (!btn) return;
    const productGid = btn.dataset.productGid;
    const variantGid = btn.dataset.variantGid;
    btn.disabled = true;
    try {
      await add(productGid, variantGid);
      btn.classList.add('is-active');
      document.dispatchEvent(new CustomEvent('wishlist:changed'));
    } finally {
      btn.disabled = false;
    }
  });
})();
