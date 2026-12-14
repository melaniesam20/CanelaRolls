/* Canela Rolls - carrito y comportamientos del sitio (sin dependencias, solo Bootstrap local) */
(function () {
  'use strict';

  var KEY = 'canelaCart', OKEY = 'canelaOrder', EKEY = 'canelaEnvio';
  var COSTO_DELIVERY = 10;
  var mem = {};

  /* ---------- Almacenamiento (localStorage con respaldo en memoria) ---------- */
  function rd(k, def) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; }
    catch (e) { return (k in mem) ? mem[k] : def; }
  }
  function wr(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; }
  }
  function del(k) {
    try { localStorage.removeItem(k); } catch (e) { delete mem[k]; }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function bs(n) { return 'Bs ' + n; }

  /* ---------- Carrito ---------- */
  function getCart() { return rd(KEY, []); }
  function saveCart(c) { wr(KEY, c); updateBadge(); }
  function count() { return getCart().reduce(function (a, i) { return a + i.qty; }, 0); }
  function subtotal() { return getCart().reduce(function (a, i) { return a + i.qty * i.precio; }, 0); }
  function getEnvio() { return rd(EKEY, 'recojo'); }
  function costoEnvio() { return (getEnvio() === 'delivery' && count() > 0) ? COSTO_DELIVERY : 0; }

  function addItem(p, qty) {
    var c = getCart(), found = null;
    for (var i = 0; i < c.length; i++) { if (c[i].id === p.id) { found = c[i]; break; } }
    if (found) { found.qty += qty; } else { c.push({ id: p.id, nombre: p.nombre, precio: p.precio, img: p.img, qty: qty }); }
    saveCart(c);
  }
  function setQty(id, q) {
    var c = getCart();
    c = c.map(function (i) { if (i.id === id) { i.qty = q; } return i; })
         .filter(function (i) { return i.qty > 0; });
    saveCart(c);
  }
  function removeItem(id) { saveCart(getCart().filter(function (i) { return i.id !== id; })); }

  function updateBadge() {
    var n = count();
    var badges = document.querySelectorAll('.cart-badge');
    for (var i = 0; i < badges.length; i++) {
      badges[i].textContent = n;
      badges[i].classList.toggle('show', n > 0);
    }
    var links = document.querySelectorAll('.cart-link');
    for (var j = 0; j < links.length; j++) {
      links[j].setAttribute('aria-label', 'Ver carrito, ' + n + (n === 1 ? ' producto' : ' productos'));
    }
  }

  /* ---------- Aviso (toast de Bootstrap) ---------- */
  function toast(html) {
    var wrap = document.getElementById('toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'toast-wrap';
      wrap.className = 'toast-container position-fixed bottom-0 end-0 p-3';
      wrap.style.zIndex = 1090;
      document.body.appendChild(wrap);
    }
    var t = document.createElement('div');
    t.className = 'toast align-items-center';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
    t.innerHTML = '<div class="d-flex"><div class="toast-body">' + html +
      '</div><button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>';
    wrap.appendChild(t);
    if (window.bootstrap && window.bootstrap.Toast) {
      var inst = new window.bootstrap.Toast(t, { delay: 2800 });
      t.addEventListener('hidden.bs.toast', function () { t.remove(); });
      inst.show();
    } else {
      t.classList.add('show');
      setTimeout(function () { t.remove(); }, 2800);
    }
  }

  /* ---------- Clics delegados ---------- */
  document.addEventListener('click', function (e) {
    var el;

    // Agregar al carrito
    el = e.target.closest('[data-add]');
    if (el) {
      var qty = 1, sel = el.getAttribute('data-qty-from');
      if (sel) {
        var q = document.querySelector(sel);
        qty = q ? (parseInt(q.textContent, 10) || 1) : 1;
      }
      var p = {
        id: el.getAttribute('data-id'),
        nombre: el.getAttribute('data-nombre'),
        precio: parseInt(el.getAttribute('data-precio'), 10),
        img: el.getAttribute('data-img')
      };
      addItem(p, qty);
      toast('<strong>' + esc(p.nombre) + '</strong> x' + qty + ' agregado. <a href="carrito.html">Ver carrito</a>');
      var card = el.closest('.product-card');
      if (card) {
        card.classList.add('added');
        setTimeout(function () { card.classList.remove('added'); }, 700);
      }
      return;
    }

    // Selector de cantidad local (inicio)
    el = e.target.closest('[data-step]');
    if (el) {
      var target = document.querySelector(el.getAttribute('data-target'));
      if (target) {
        var v = (parseInt(target.textContent, 10) || 1) + parseInt(el.getAttribute('data-step'), 10);
        target.textContent = Math.min(20, Math.max(1, v));
      }
      return;
    }

    // Cantidad dentro del carrito
    el = e.target.closest('[data-cart-step]');
    if (el) {
      var id = el.getAttribute('data-id');
      var item = getCart().filter(function (i) { return i.id === id; })[0];
      if (item) { setQty(id, Math.min(30, item.qty + parseInt(el.getAttribute('data-cart-step'), 10))); renderCart(); }
      return;
    }
    el = e.target.closest('[data-remove]');
    if (el) { removeItem(el.getAttribute('data-remove')); renderCart(); return; }
    if (e.target.closest('[data-clear]')) { saveCart([]); renderCart(); return; }

    // Filtro del menú
    el = e.target.closest('[data-filter]');
    if (el) { filterMenu(el.getAttribute('data-filter'), el); return; }

    // Galería: abrir imagen grande
    el = e.target.closest('[data-lightbox]');
    if (el) {
      var img = document.getElementById('lightbox-img'), cap = document.getElementById('lightbox-cap');
      if (img) {
        img.src = el.getAttribute('data-lightbox');
        img.alt = el.getAttribute('data-alt') || '';
        if (cap) { cap.textContent = el.getAttribute('data-alt') || ''; }
      }
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target.name === 'envio') { wr(EKEY, e.target.value); renderCart(); renderCheckout(); }
  });

  /* ---------- Menú: filtrar por categoría ---------- */
  function filterMenu(cat, btn) {
    var pills = document.querySelectorAll('[data-filter]');
    for (var i = 0; i < pills.length; i++) { pills[i].classList.remove('active'); pills[i].setAttribute('aria-pressed', 'false'); }
    btn.classList.add('active'); btn.setAttribute('aria-pressed', 'true');
    var items = document.querySelectorAll('[data-cat]'), shown = 0;
    for (var j = 0; j < items.length; j++) {
      var ok = (cat === 'todos') || items[j].getAttribute('data-cat') === cat;
      items[j].classList.toggle('d-none', !ok);
      if (ok) { shown++; }
    }
    var empty = document.getElementById('menu-empty');
    if (empty) { empty.style.display = shown ? 'none' : 'block'; }
  }

  /* ---------- Página del carrito ---------- */
  function renderCart() {
    var root = document.getElementById('cart-root');
    if (!root) { return; }
    var c = getCart();
    if (!c.length) {
      root.innerHTML = '<div class="empty-state"><span class="big" aria-hidden="true">🛒</span>' +
        '<h2>TU CARRITO ESTÁ VACÍO</h2><p class="mb-4">Todavía no agregaste ningún rollo. ¡Hay muchos sabores esperándote!</p>' +
        '<a class="btn btn-rust" href="menu.html">VER EL MENÚ</a></div>';
      return;
    }
    var envio = getEnvio();
    var rows = c.map(function (i) {
      return '<div class="cart-item"><img src="' + esc(i.img) + '" alt="' + esc(i.nombre) + '">' +
        '<div class="cart-info"><h3>' + esc(i.nombre) + '</h3><p>' + bs(i.precio) + ' c/u</p></div>' +
        '<div class="qty-box" role="group" aria-label="Cantidad de ' + esc(i.nombre) + '">' +
        '<button type="button" data-cart-step="-1" data-id="' + esc(i.id) + '" aria-label="Quitar uno">&minus;</button>' +
        '<span class="qty-val">' + i.qty + '</span>' +
        '<button type="button" data-cart-step="1" data-id="' + esc(i.id) + '" aria-label="Agregar uno">+</button></div>' +
        '<div class="cart-line">' + bs(i.qty * i.precio) + '</div>' +
        '<button type="button" class="cart-remove" data-remove="' + esc(i.id) + '" aria-label="Eliminar ' + esc(i.nombre) + '">&times;</button></div>';
    }).join('');
    var sub = subtotal(), env = costoEnvio();
    root.innerHTML = '<div class="row g-4"><div class="col-lg-8">' + rows +
      '<div class="d-flex flex-wrap gap-2 justify-content-between mt-3">' +
      '<a class="btn btn-outline-rust" href="menu.html">&larr; SEGUIR COMPRANDO</a>' +
      '<button type="button" class="btn btn-outline-rust" data-clear>VACIAR CARRITO</button></div></div>' +
      '<div class="col-lg-4"><aside class="summary-card"><h2>RESUMEN</h2>' +
      '<p class="form-label mb-2">¿CÓMO RECIBES TU PEDIDO?</p>' +
      '<label class="option-card"><input class="form-check-input me-2" type="radio" name="envio" value="recojo"' + (envio === 'recojo' ? ' checked' : '') + '><strong>Recojo en tienda</strong><small>Gratis</small></label>' +
      '<label class="option-card"><input class="form-check-input me-2" type="radio" name="envio" value="delivery"' + (envio === 'delivery' ? ' checked' : '') + '><strong>Delivery en La Paz</strong><small>' + bs(COSTO_DELIVERY) + '</small></label>' +
      '<div class="summary-row mt-3"><span>Subtotal</span><span>' + bs(sub) + '</span></div>' +
      '<div class="summary-row"><span>Envío</span><span>' + (env ? bs(env) : 'Gratis') + '</span></div>' +
      '<div class="summary-row total"><span>TOTAL</span><span>' + bs(sub + env) + '</span></div>' +
      '<a class="btn btn-rust w-100 mt-3" href="checkout.html">FINALIZAR PEDIDO</a></aside></div></div>';
  }

  /* ---------- Checkout ---------- */
  function renderCheckout() {
    var box = document.getElementById('checkout-summary');
    if (!box) { return; }
    var c = getCart(), form = document.getElementById('checkout-wrap'), empty = document.getElementById('checkout-empty');
    if (!c.length) {
      if (form) { form.classList.add('d-none'); }
      if (empty) { empty.classList.remove('d-none'); }
      return;
    }
    if (form) { form.classList.remove('d-none'); }
    if (empty) { empty.classList.add('d-none'); }
    var sub = subtotal(), env = costoEnvio(), envio = getEnvio();
    box.innerHTML = c.map(function (i) {
      return '<div class="mini-line"><span>' + i.qty + ' &times; ' + esc(i.nombre) + '</span><span>' + bs(i.qty * i.precio) + '</span></div>';
    }).join('') +
      '<div class="summary-row mt-2"><span>Subtotal</span><span>' + bs(sub) + '</span></div>' +
      '<div class="summary-row"><span>Envío</span><span>' + (env ? bs(env) : 'Gratis') + '</span></div>' +
      '<div class="summary-row total"><span>TOTAL</span><span>' + bs(sub + env) + '</span></div>';
    var tag = document.getElementById('envio-tag');
    if (tag) { tag.textContent = envio === 'delivery' ? 'Delivery en La Paz' : 'Recojo en tienda'; }
    var addr = document.getElementById('bloque-direccion');
    if (addr) {
      addr.classList.toggle('d-none', envio !== 'delivery');
      var inputs = addr.querySelectorAll('input,select');
      for (var k = 0; k < inputs.length; k++) { inputs[k].required = (envio === 'delivery') && inputs[k].hasAttribute('data-req'); }
    }
  }

  function initCheckoutForm() {
    var form = document.getElementById('checkout-form');
    if (!form) { return; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.classList.add('was-validated');
      if (!form.checkValidity()) {
        var bad = form.querySelector(':invalid');
        if (bad) { bad.focus(); }
        return;
      }
      var f = new FormData(form), c = getCart();
      if (!c.length) { return; }
      var envio = getEnvio();
      var order = {
        id: 'CR-' + Date.now().toString(36).toUpperCase().slice(-6),
        fecha: new Date().toLocaleString('es-BO'),
        items: c,
        subtotal: subtotal(),
        envio: envio,
        costoEnvio: costoEnvio(),
        total: subtotal() + costoEnvio(),
        nombre: f.get('nombre'),
        telefono: f.get('telefono'),
        direccion: envio === 'delivery' ? (f.get('direccion') + ', ' + f.get('zona')) : '',
        pago: f.get('pago'),
        nota: f.get('nota') || ''
      };
      wr(OKEY, order);
      saveCart([]);
      window.location.href = 'confirmacion.html';
    });
  }

  /* ---------- Confirmación ---------- */
  function renderConfirm() {
    var root = document.getElementById('confirm-root');
    if (!root) { return; }
    var o = rd(OKEY, null);
    if (!o) {
      root.innerHTML = '<div class="empty-state"><span class="big" aria-hidden="true">🧁</span><h2>NO HAY PEDIDOS RECIENTES</h2>' +
        '<p class="mb-4">Cuando hagas un pedido, aquí verás tu comprobante.</p><a class="btn btn-rust" href="menu.html">VER EL MENÚ</a></div>';
      return;
    }
    var lines = o.items.map(function (i) {
      return '<div class="mini-line"><span>' + i.qty + ' &times; ' + esc(i.nombre) + '</span><span>' + bs(i.qty * i.precio) + '</span></div>';
    }).join('');
    root.innerHTML = '<div class="form-card text-center">' +
      '<div class="success-mark" aria-hidden="true">&#10003;</div>' +
      '<h1 class="h2 mb-2" style="font-family:var(--f-head);color:var(--coffee)">¡GRACIAS, ' + esc(o.nombre).toUpperCase() + '!</h1>' +
      '<p>Recibimos tu pedido y lo estamos preparando con mucho cariño.</p>' +
      '<p class="mb-4"><span class="order-number">' + esc(o.id) + '</span></p>' +
      '<div class="text-start mx-auto" style="max-width:480px">' + lines +
      '<div class="summary-row mt-2"><span>Envío</span><span>' + (o.costoEnvio ? bs(o.costoEnvio) : 'Gratis') + '</span></div>' +
      '<div class="summary-row total"><span>TOTAL</span><span>' + bs(o.total) + '</span></div>' +
      '<hr><p class="mb-1"><strong>Entrega:</strong> ' + (o.envio === 'delivery' ? 'Delivery &mdash; ' + esc(o.direccion) : 'Recojo en tienda') + '</p>' +
      '<p class="mb-1"><strong>Pago:</strong> ' + esc(o.pago) + '</p>' +
      '<p class="mb-1"><strong>Contacto:</strong> ' + esc(o.telefono) + '</p>' +
      (o.nota ? '<p class="mb-1"><strong>Nota:</strong> ' + esc(o.nota) + '</p>' : '') + '</div>' +
      '<div class="d-flex flex-wrap gap-2 justify-content-center mt-4">' +
      '<a class="btn btn-rust" href="menu.html">PEDIR ALGO MÁS</a>' +
      '<a class="btn btn-outline-rust" href="index.html">VOLVER AL INICIO</a></div></div>';
  }

  /* ---------- Formulario de contacto ---------- */
  function initContact() {
    var form = document.getElementById('contact-form');
    if (!form) { return; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      form.classList.add('was-validated');
      if (!form.checkValidity()) { var bad = form.querySelector(':invalid'); if (bad) { bad.focus(); } return; }
      var ok = document.getElementById('contact-ok');
      if (ok) { ok.classList.remove('d-none'); ok.focus(); }
      form.reset(); form.classList.remove('was-validated');
    });
  }

  /* ---------- Inicio ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    updateBadge();
    renderCart();
    renderCheckout();
    initCheckoutForm();
    renderConfirm();
    initContact();
  });
})();
