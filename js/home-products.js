/* =========================================================
   Accueil — produits en vedette générés depuis Shopify
   ---------------------------------------------------------
   Les cartes de l'accueil sont reconstruites à partir du
   catalogue Shopify : les produits supprimés sont remplacés
   par des produits existants, les nouveaux produits peuvent
   apparaître automatiquement, et les images / prix / badges
   suivent Shopify sans republier le site.

   Le balisage statique de index.html sert de repli si Shopify
   est indisponible ou non configuré.
   ========================================================= */
(function () {
  'use strict';

  var MAX_PRODUCTS = 3;

  // L'accueil met en avant les 3 produits de la catégorie
  // « Revêtements », tous siglés « Populaire ».
  var FEATURED_CATEGORY = 'revetements';

  var QUERY = [
    'query HomeProducts {',
    '  products(first: 250, sortKey: BEST_SELLING) {',
    '    edges { node {',
    '      handle title availableForSale productType tags',
    '      featuredImage { url altText width height }',
    '      priceRange { minVariantPrice { amount currencyCode } }',
    '    } }',
    '  }',
    '}'
  ].join('\n');

  function norm(value) {
    var s = String(value == null ? '' : value).toLowerCase();
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (err) {}
    return s;
  }

  function isFeatured(p) {
    return [p.productType].concat(p.tags || []).map(norm).indexOf(FEATURED_CATEGORY) !== -1;
  }

  function ready(fn) {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn);
  }

  function pickProducts(nodes, S) {
    var byHandle = {};
    nodes.forEach(function (p) {
      if (p && p.handle && p.featuredImage && p.featuredImage.url) byHandle[p.handle] = p;
    });

    var selected = [];
    var used = {};

    // 1. Produits de la catégorie « Revêtements » (ordre Shopify).
    nodes.forEach(function (p) {
      if (p && selected.length < MAX_PRODUCTS && isFeatured(p)) {
        selected.push(p);
        used[p.handle] = true;
      }
    });

    // 2. Complète les places libres avec des produits réels,
    //    en priorisant ceux qui sont en stock.
    function fill(onlyAvailable) {
      nodes.forEach(function (p) {
        if (selected.length >= MAX_PRODUCTS) return;
        if (!p || !p.featuredImage || !p.featuredImage.url) return;
        if (used[p.handle]) return;
        if (onlyAvailable && !p.availableForSale) return;
        selected.push(p);
        used[p.handle] = true;
      });
    }
    fill(true);
    fill(false);

    return selected;
  }

  function cardHTML(p, S) {
    var img = p.featuredImage || {};
    var url = S.imageUrl ? S.imageUrl(img.url, 900) : img.url;
    var alt = img.altText || p.title;
    var width = img.width || 600;
    var height = img.height || 750;

    var badge = '';
    if (!p.availableForSale) {
      badge = '<span class="product__badge product__badge--out">Épuisé</span>';
    } else if (isFeatured(p)) {
      badge = '<span class="product__badge">Populaire</span>';
    }

    var min = p.priceRange && p.priceRange.minVariantPrice;
    var amount = min ? parseFloat(min.amount) : 0;
    var price = isFinite(amount) && amount > 0
      ? 'À partir de <strong>' + S.esc(S.money(amount, min.currencyCode)) + '</strong>'
      : 'Prix sur demande';

    return '<li>' +
      '<a class="product" href="produit.html?handle=' + encodeURIComponent(p.handle) + '">' +
        '<span class="product__media">' +
          '<img src="' + S.esc(url) + '" alt="' + S.esc(alt) + '" width="' + Number(width) + '" height="' + Number(height) + '" data-shopify-handle="' + S.esc(p.handle) + '" data-shopify-loaded="1">' +
          badge +
        '</span>' +
        '<span class="product__body">' +
          '<span class="product__name">' + S.esc(p.title) + '</span>' +
          '<span class="product__price">' + price + '</span>' +
        '</span>' +
      '</a>' +
    '</li>';
  }

  function start() {
    var S = window.ArtemisShopify;
    var list = document.querySelector('.product-list');
    if (!S || typeof S.configured !== 'function' || !S.configured() || !list) return;

    S.graphql(QUERY).then(function (data) {
      if (!data || !data.products || !data.products.edges) return;
      var nodes = data.products.edges.map(function (e) { return e.node; }).filter(Boolean);
      if (!nodes.length) return;

      var selected = pickProducts(nodes, S);
      if (!selected.length) return;

      // Remplacement instantané : toute carte statique (produit
      // supprimé, image obsolète, mauvais prix) est remplacée.
      list.innerHTML = selected.map(function (p) { return cardHTML(p, S); }).join('');
    }).catch(function (err) {
      // Shopify indisponible : on conserve le balisage statique de repli.
      console.warn('[accueil] produits Shopify indisponibles — cartes locales conservées.', err);
    });
  }

  ready(start);
})();
