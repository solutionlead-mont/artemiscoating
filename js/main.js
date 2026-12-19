/* =========================================================
   Artemis Coating — comportements du site
   Chaque module est indépendant : si un élément manque sur la
   page (menu non chargé, pas de formulaire…), les autres
   continuent de fonctionner.
   ========================================================= */
(function () {
  'use strict';

  function safe(name, fn) {
    try { fn(); } catch (err) { console.error('[Artemis] Module « ' + name + ' » :', err); }
  }

  /* ---------- 1. Formulaire de redirection (accueil) ----------
     Délégation d'événements : fonctionne même si le HTML est
     inséré ou remplacé après le chargement du script. */
  function initRouter() {
    if (window.__artemisRouter) return;
    window.__artemisRouter = true;

    function showStep(form, n) {
      var s1 = form.querySelector('#step-1'), s2 = form.querySelector('#step-2');
      var label = form.querySelector('#step-label'), bar2 = form.querySelector('#bar-2');
      if (s1) s1.hidden = n !== 1;
      if (s2) s2.hidden = n !== 2;
      if (label) label.textContent = 'Étape ' + n + ' / 2';
      if (bar2) bar2.classList.toggle('is-on', n === 2);
      var first = (n === 2 ? s2 : s1);
      first = first && first.querySelector('input');
      if (first) first.focus({ preventScroll: true });
    }

    function setStatus(form, text) {
      var st = form.querySelector('.router-status');
      if (!st) {
        st = document.createElement('p');
        st.className = 'router-status';
        st.setAttribute('role', 'status');
        form.appendChild(st);
      }
      st.textContent = text;
    }

    function choose(input) {
      var form = input.closest('#router');
      if (!form) return;
      // une seule case cochée par étape
      form.querySelectorAll('input[name="' + input.name + '"]').forEach(function (o) { o.checked = (o === input); });

      if (input.getAttribute('data-step') === '2') {
        setTimeout(function () { showStep(form, 2); }, 200);
        return;
      }
      var url = input.getAttribute('data-go');
      if (!url) return;
      var label = input.closest('.choice');
      label = label ? label.querySelector('strong') : null;
      setStatus(form, 'Redirection… ' + (label ? label.textContent : ''));
      setTimeout(function () { window.location.href = url; }, 300);
    }

    // « change » couvre clic, toucher et clavier (barre espace)
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.matches && t.matches('#router input[type="checkbox"]') && t.checked) choose(t);
    });

    // Bouton « Modifier » de l'étape 2
    document.addEventListener('click', function (e) {
      var back = e.target.closest && e.target.closest('#step-back');
      if (!back) return;
      var form = back.closest('#router');
      form.querySelectorAll('input').forEach(function (o) { o.checked = false; });
      var st = form.querySelector('.router-status'); if (st) st.textContent = '';
      showStep(form, 1);
    });

    // Retour arrière du navigateur : décocher (le navigateur garde parfois l'état coché)
    window.addEventListener('pageshow', function () {
      document.querySelectorAll('#router input').forEach(function (o) { o.checked = false; });
      var st = document.querySelector('#router .router-status'); if (st) st.textContent = '';
    });
  }

  /* ---------- 2. Barre de navigation collante ---------- */
  function initSticky() {
    var header = document.getElementById('header');
    if (!header) return;
    function onScroll() { header.classList.toggle('is-scrolled', window.scrollY > 40); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 3. Menus déroulants (clic + clavier ; survol en CSS) ---------- */
  function initDropdowns() {
    var header = document.getElementById('header');
    var items = document.querySelectorAll('[data-dropdown]');
    if (!items.length) return;
    function closeAll() {
      items.forEach(function (i) {
        i.classList.remove('is-open');
        var b = i.querySelector('.nav-link'); if (b) b.setAttribute('aria-expanded', 'false');
      });
      if (header) header.classList.remove('has-open');
    }
    items.forEach(function (item) {
      var btn = item.querySelector('.nav-link');
      if (!btn) return;
      btn.addEventListener('click', function () {
        var open = !item.classList.contains('is-open');
        closeAll();
        item.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (header) header.classList.toggle('has-open', open);
      });
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('[data-dropdown]')) closeAll(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  }

  /* ---------- 4. Menu mobile ---------- */
  function initMobileMenu() {
    var menu = document.getElementById('mobile-menu');
    var burger = document.getElementById('burger');
    var close = document.getElementById('mm-close');
    if (!menu || !burger) return;
    function openMenu() { menu.classList.add('is-open'); burger.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; }
    function closeMenu() { menu.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; }
    burger.addEventListener('click', openMenu);
    if (close) close.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    menu.querySelectorAll('[data-acc]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var panel = document.getElementById(btn.getAttribute('data-acc'));
        var open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        if (panel) panel.classList.toggle('is-open', open);
        var pl = btn.querySelector('.plus'); if (pl) pl.textContent = open ? '−' : '+';
      });
    });
  }

  /* ---------- 3b. Formulaire contact (webhook LeadConnector) ---------- */
  function initContactForm() {
    var form = document.querySelector('[data-contact-form]') || document.getElementById('contact-form');
    if (!form) return;
    var status = document.getElementById('contact-form-status');
    var WEBHOOK = 'https://services.leadconnectorhq.com/hooks/lvss9d4i38XSQXA2R6Ut/webhook-trigger/4bd64033-f2c2-4d1d-a538-7a7a9d1d2401';
    function setStatus(msg, err, ok){
      if(!status) return;
      status.textContent = msg || '';
      status.style.color = err ? '#E07A6A' : (ok ? '#7FBF8A' : '#C8C1B4');
      status.style.fontWeight = ok ? '700' : '400';
      status.style.fontSize = ok ? '18px' : '14px';
    }
    form.addEventListener('submit', async function(e){
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      var fd = new FormData(form);
      var prenom = String(fd.get('prenom') || '').trim();
      var nom = String(fd.get('nom') || '').trim();
      var payload = {
        prenom: prenom,
        nom: nom,
        nom_complet: (prenom + ' ' + nom).trim(),
        email: String(fd.get('email') || '').trim(),
        telephone: String(fd.get('telephone') || '').trim(),
        type_demande: String(fd.get('type') || '').trim(),
        details: String(fd.get('details') || '').trim(),
        consentement: !!fd.get('consentement'),
        page: window.location.href,
        source: 'site-artemis-contact'
      };
      if(btn){ btn.disabled = true; btn.dataset.originalText = btn.textContent; btn.textContent = 'Envoi en cours...'; }
      setStatus('Envoi de votre demande...');
      try {
        var res = await fetch(WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if(!res.ok && res.type !== 'opaque'){
          throw new Error('HTTP ' + res.status);
        }
        setStatus('Merci ! Votre demande a été envoyée.', false, true);
        form.reset();
      } catch (err) {
        console.error('[Artemis] Envoi formulaire contact:', err);
        setStatus("Impossible d'envoyer la demande pour le moment. Appelez-nous au +1 (819) 388-8343.", true);
      } finally {
        if(btn){ btn.disabled = false; btn.textContent = btn.dataset.originalText || 'Envoyer ma demande ?'; }
      }
    });
  }

  /* ---------- 5. Panier ----------
     Les produits sont enregistrés dans le localStorage du navigateur.
     Le même script gère l'ajout depuis la boutique, la pastille du menu
     et l'affichage de la page panier.html. */
  var CART_KEY = 'artemis-cart-v1';

  function cartRead() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) { return []; }
  }

  function cartWrite(list) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(list)); } catch (err) {}
    cartRefresh();
  }

  function cartCount() {
    return cartRead().reduce(function (sum, item) { return sum + (item.qty || 1); }, 0);
  }

  function cartMoney(value, currency) {
    if (value == null || !isFinite(value)) return null;
    try {
      return new Intl.NumberFormat('fr-CA', { style: 'currency', currency: currency || 'CAD' }).format(value);
    } catch (err) { return value.toFixed(2) + ' $'; }
  }

  function cartParsePrice(text) {
    if (!text) return null;
    var match = String(text).replace(/\u00a0/g, ' ').match(/(\d+(?:[.,]\d+)?)/);
    if (!match) return null;
    var n = parseFloat(match[1].replace(',', '.'));
    return isFinite(n) ? n : null;
  }

  function cartUpdateBadges() {
    var count = cartCount();
    document.querySelectorAll('[data-cart-count]').forEach(function (el) {
      el.textContent = String(count);
      el.hidden = count === 0;
      if (count > 0) {
        el.classList.remove('is-bump');
        void el.offsetWidth;
        el.classList.add('is-bump');
      }
    });
  }

  function cartEscape(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cartProductFrom(btn) {
    var card = btn.closest('article');
    var d = btn.dataset || {};

    /* Produit Shopify : les données viennent des attributs data-* de la carte. */
    if (d.variantId) {
      var fallbackName = card && card.querySelector('h2')
        ? card.querySelector('h2').textContent.replace(/\s+/g, ' ').trim()
        : 'Produit';
      return {
        id: d.variantId,
        variantId: d.variantId,
        variantTitle: d.variantTitle || '',
        name: d.name || fallbackName,
        meta: d.meta || '',
        image: d.image || '',
        price: d.price != null && d.price !== '' ? parseFloat(d.price) : null,
        currency: d.currency || 'CAD',
        qty: Math.max(1, parseInt(d.qty, 10) || 1)
      };
    }

    if (!card) return null;
    var nameEl = card.querySelector('h2');
    // Le premier span du bloc d'information (à côté du h2) est la catégorie,
    // pas la légende affichée sur l'image.
    var infoEl = nameEl ? nameEl.parentElement : card;
    var metaEl = infoEl ? infoEl.querySelector('span') : null;
    var imgEl = card.querySelector('img');
    var priceEl = btn.parentElement ? btn.parentElement.querySelector('span') : null;
    var image = imgEl ? imgEl.getAttribute('src') : '';
    var name = nameEl ? nameEl.textContent.replace(/\s+/g, ' ').trim() : 'Produit';
    var meta = metaEl ? metaEl.textContent.replace(/\s+/g, ' ').trim() : '';
    return {
      id: card.getAttribute('data-product-id') || image || ('p:' + name + '|' + meta),
      name: name,
      meta: meta,
      image: image,
      price: cartParsePrice(priceEl ? priceEl.textContent : ''),
      currency: 'CAD'
    };
  }

  function cartAdd(product) {
    if (!product) return;
    var list = cartRead();
    var addQty = Math.max(1, parseInt(product.qty, 10) || 1);
    var found = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === product.id) { found = list[i]; break; }
    }
    if (found) {
      found.qty = (found.qty || 1) + addQty;
      found.price = product.price;
      found.name = product.name;
      found.meta = product.meta;
      found.image = product.image;
      found.variantId = product.variantId;
      found.variantTitle = product.variantTitle;
      found.currency = product.currency;
    } else {
      list.push({
        id: product.id,
        variantId: product.variantId || null,
        variantTitle: product.variantTitle || '',
        name: product.name,
        meta: product.meta,
        image: product.image,
        price: product.price,
        currency: product.currency || 'CAD',
        qty: addQty
      });
    }
    cartWrite(list);
    cartToast(product.name);
  }

  function cartAction(action, id) {
    var list = cartRead();
    if (action === 'clear') {
      list = [];
    } else {
      for (var i = 0; i < list.length; i++) {
        if (list[i].id !== id) continue;
        if (action === 'inc') list[i].qty = (list[i].qty || 1) + 1;
        else if (action === 'dec') {
          list[i].qty = (list[i].qty || 1) - 1;
          if (list[i].qty < 1) list.splice(i, 1);
        } else if (action === 'remove') {
          list.splice(i, 1);
        }
        break;
      }
    }
    cartWrite(list);
  }

  function cartToast(name) {
    var toast = document.querySelector('.cart-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'cart-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.innerHTML = '<span class="cart-toast__text"></span><a href="panier.html">Voir le panier →</a>';
      document.body.appendChild(toast);
    }
    var text = toast.querySelector('.cart-toast__text');
    if (text) text.textContent = (name ? name + ' ajouté au panier' : 'Produit ajouté au panier');
    toast.classList.add('is-on');
    clearTimeout(cartToast._timer);
    cartToast._timer = setTimeout(function () { toast.classList.remove('is-on'); }, 2600);
  }

  function cartRender() {
    var itemsEl = document.querySelector('[data-cart-items]');
    if (!itemsEl) return;

    var list = cartRead();
    var count = list.reduce(function (sum, item) { return sum + (item.qty || 1); }, 0);
    var content = document.querySelector('[data-cart-content]');
    var empty = document.querySelector('[data-cart-empty]');
    var clearBtns = document.querySelectorAll('[data-cart-action="clear"]');

    document.querySelectorAll('[data-cart-count-label]').forEach(function (el) {
      el.textContent = String(count);
    });

    if (!list.length) {
      itemsEl.innerHTML = '';
      if (content) content.hidden = true;
      if (empty) empty.hidden = false;
      clearBtns.forEach(function (b) { b.hidden = true; });
      return;
    }

    if (content) content.hidden = false;
    if (empty) empty.hidden = true;
    clearBtns.forEach(function (b) { b.hidden = false; });

    itemsEl.innerHTML = list.map(function (item) {
      var qty = item.qty || 1;
      var unit = cartMoney(item.price, item.currency);
      var line = item.price != null ? cartMoney(item.price * qty, item.currency) : null;
      var meta = item.meta || '';
      if (item.variantTitle && item.variantTitle !== 'Default Title') {
        meta = meta ? meta + ' · ' + item.variantTitle : item.variantTitle;
      }
      return '' +
        '<article class="cart-item">' +
          (item.image
            ? '<a class="cart-item__media" href="produits.html"><img src="' + cartEscape(item.image) + '" alt="' + cartEscape(item.name) + '" loading="lazy"></a>'
            : '<span class="cart-item__media cart-item__media--empty" aria-hidden="true"></span>') +
          '<div class="cart-item__info">' +
            (meta ? '<span class="cart-item__meta">' + cartEscape(meta) + '</span>' : '') +
            '<h2 class="cart-item__name">' + cartEscape(item.name) + '</h2>' +
            '<span class="cart-item__unit">' + (unit || 'Prix sur demande') + '</span>' +
            '<div class="cart-item__controls">' +
              '<div class="qty" role="group" aria-label="Quantité">' +
                '<button type="button" data-cart-action="dec" data-id="' + cartEscape(item.id) + '" aria-label="Diminuer la quantité">−</button>' +
                '<span aria-live="polite">' + qty + '</span>' +
                '<button type="button" data-cart-action="inc" data-id="' + cartEscape(item.id) + '" aria-label="Augmenter la quantité">+</button>' +
              '</div>' +
              '<button type="button" class="cart-item__remove" data-cart-action="remove" data-id="' + cartEscape(item.id) + '">Retirer</button>' +
            '</div>' +
          '</div>' +
          '<div class="cart-item__line">' + (line || '—') + '</div>' +
        '</article>';
    }).join('');

    var subtotal = 0;
    var allPriced = true;
    list.forEach(function (item) {
      if (item.price == null) allPriced = false;
      else subtotal += item.price * (item.qty || 1);
    });
    var currency = list.length ? (list[0].currency || 'CAD') : 'CAD';
    var total = allPriced ? cartMoney(subtotal, currency) : null;
    var subtotalEl = document.querySelector('[data-cart-subtotal]');
    var totalEl = document.querySelector('[data-cart-total]');
    var noteEl = document.querySelector('[data-cart-note]');
    if (subtotalEl) subtotalEl.textContent = total || 'Sur demande';
    if (totalEl) totalEl.textContent = total || 'Sur demande';
    if (noteEl) noteEl.textContent = allPriced
      ? (shopifyConfigured()
        ? 'Taxes et livraison calculées à l\'étape du paiement.'
        : 'Taxes et livraison à confirmer.')
      : 'Certains prix sont à confirmer : nous vous enverrons une soumission détaillée.';
  }

  /* Le libellé du bouton dépend de la configuration Shopify :
     paiement en ligne si la boutique est branchée, soumission sinon. */
  function shopifyConfigured() {
    return !!(window.ArtemisShopify && window.ArtemisShopify.configured && window.ArtemisShopify.configured());
  }

  function cartSyncCheckout() {
    var btn = document.querySelector('[data-cart-checkout]');
    if (!btn) return;
    btn.textContent = shopifyConfigured() ? 'Passer à la caisse →' : 'Nous contacter →';
    if (!shopifyConfigured()) btn.setAttribute('href', 'contact.html');
  }

  function cartRefresh() {
    cartUpdateBadges();
    if (document.querySelector('[data-cart-page]')) cartRender();
    cartSyncCheckout();
  }

  function initCart() {
    if (!window.__artemisCart) {
      window.__artemisCart = true;
      document.addEventListener('click', function (e) {
        /* Bouton de paiement : Shopify si configuré, sinon lien vers contact.html. */
        var checkout = e.target.closest && e.target.closest('[data-cart-checkout]');
        if (checkout && shopifyConfigured()) {
          e.preventDefault();
          if (checkout.getAttribute('data-busy') === '1') return;
          var list = cartRead();
          if (!list.length) return;
          var checkoutLabel = checkout.getAttribute('data-label') || checkout.textContent;
          checkout.setAttribute('data-label', checkoutLabel);
          checkout.setAttribute('data-busy', '1');
          checkout.setAttribute('aria-busy', 'true');
          checkout.textContent = 'Redirection…';
          window.ArtemisShopify.checkout(list).then(function () {
            /* Redirection vers le checkout Shopify en cours. */
          }).catch(function (err) {
            console.warn('[Artemis] Paiement Shopify indisponible :', err);
            checkout.removeAttribute('data-busy');
            checkout.removeAttribute('aria-busy');
            checkout.textContent = checkoutLabel;
            window.alert('Le paiement en ligne est momentanément indisponible. Nous vous redirigeons vers le formulaire de contact.');
            window.location.href = 'contact.html';
          });
          return;
        }

        var add = e.target.closest && e.target.closest('[data-add-to-cart]');
        if (add) {
          e.preventDefault();
          var product = cartProductFrom(add);
          if (product) {
            cartAdd(product);
            var original = add.getAttribute('data-label') || add.textContent;
            add.setAttribute('data-label', original);
            add.textContent = 'Ajouté ✓';
            add.classList.add('is-added');
            clearTimeout(add._cartTimer);
            add._cartTimer = setTimeout(function () {
              add.textContent = original;
              add.classList.remove('is-added');
            }, 1600);
          }
          return;
        }
        var action = e.target.closest && e.target.closest('[data-cart-action]');
        if (!action) return;
        var name = action.getAttribute('data-cart-action');
        if (name === 'clear') {
          if (window.confirm('Vider le panier ?')) cartAction('clear');
        } else {
          cartAction(name, action.getAttribute('data-id'));
        }
      });
      window.addEventListener('storage', function (e) {
        if (e.key === CART_KEY) cartRefresh();
      });
    }
    cartRefresh();
  }

  /* API publique du panier (utilisée par js/shopify.js et la page panier). */
  window.ArtemisCart = {
    read: cartRead,
    write: cartWrite,
    refresh: cartRefresh,
    money: cartMoney
  };

  /* ---------- 6. FAQ (accordéon questions/réponses) ---------- */
  function initFaq() {
    if (window.__artemisFaq) return;
    window.__artemisFaq = true;
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('button[aria-expanded]');
      if (!btn) return;
      // Only handle FAQ-style toggles: button followed by a <p> answer in the same container
      var answer = btn.nextElementSibling;
      if (!answer || answer.tagName !== 'P') return;
      // Make sure this looks like our FAQ block (button contains the +/- marker span)
      var icon = btn.querySelector('span[aria-hidden="true"]');
      if (!icon || (icon.textContent !== '+' && icon.textContent !== '−' && icon.textContent !== '-')) return;

      var open = btn.getAttribute('aria-expanded') === 'true';
      // Close other items in the same FAQ list
      var item = btn.parentElement;
      var list = item && item.parentElement ? item.parentElement : null;
      if (list) {
        list.querySelectorAll('button[aria-expanded="true"]').forEach(function (other) {
          if (other === btn) return;
          var otherAnswer = other.nextElementSibling;
          var otherIcon = other.querySelector('span[aria-hidden="true"]');
          other.setAttribute('aria-expanded', 'false');
          other.style.color = '#ECE6DA';
          if (otherIcon) otherIcon.textContent = '+';
          if (otherAnswer && otherAnswer.tagName === 'P') otherAnswer.hidden = true;
        });
      }

      btn.setAttribute('aria-expanded', String(!open));
      btn.style.color = open ? '#ECE6DA' : '#C9A46A';
      if (icon) icon.textContent = open ? '+' : '−';
      answer.hidden = open;
    });
  }

  /* ---------- 7. Divers ---------- */
  function initMisc() {
    var y = document.getElementById('year');
    if (y) y.textContent = new Date().getFullYear();
    var v = document.querySelector('.hero__bg');
    if (v && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); }
  }

  /* ---------- 8. Bouton estimation : éviter le chevauchement du pied de page ---------- */
  function initFabAvoidFooter() {
    var fab = document.querySelector('.fab-est');
    var footer = document.querySelector('.footer');
    if (!fab || !footer || fab.__avoidFooter) return;
    fab.__avoidFooter = true;
    function update() {
      var base = window.matchMedia('(max-width:640px)').matches ? 12 : 24;
      var fr = footer.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      var overlap = (vh - fr.top) + base;
      if (overlap > base) {
        var maxBottom = Math.max(base, vh - fab.offsetHeight - 8);
        fab.style.bottom = Math.min(overlap, maxBottom) + 'px';
      } else {
        fab.style.bottom = '';
      }
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.addEventListener('load', update);
    update();
  }

  /* ---------- Démarrage ----------
     Le formulaire démarre tout de suite.
     Le menu et le pied de page démarrent quand ils sont présents :
     immédiatement (fichier unique) ou après leur insertion (version modulaire). */
  function startPage() { safe('formulaire', initRouter); safe('contact', initContactForm); safe('FAQ', initFaq); safe('panier', initCart); safe('divers', initMisc); safe('fab footer', initFabAvoidFooter); }
  function startLayout() {
    if (window.__artemisLayout) return;
    window.__artemisLayout = true;
    safe('barre collante', initSticky);
    safe('menus déroulants', initDropdowns);
    safe('menu mobile', initMobileMenu);
    safe('FAQ', initFaq);
    safe('panier', initCart);
    safe('divers', initMisc);
    safe('fab footer', initFabAvoidFooter);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startPage);
  else startPage();

  var usesIncludes = document.querySelector('[data-include]') && !window.__partialsLoaded;
  if (usesIncludes) document.addEventListener('partials:loaded', startLayout, { once: true });
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startLayout);
  else startLayout();
})();
