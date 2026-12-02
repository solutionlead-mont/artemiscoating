/* =========================================================
   Artemis Coating — sélecteur de langue FR / EN.

   Traduction du site entier côté navigateur, sans clé d'API :
   - le choix de langue est mémorisé dans le cookie « googtrans »
     (/fr/en), le même que celui utilisé par Google Traduction ;
   - les textes de la page sont traduits via le service public de
     Google (translate.googleapis.com), par lots et mis en cache dans
     le navigateur pour éviter de retraduire à chaque page.

   Les boutons FR / EN sont gérés par délégation d'événements : ils
   peuvent être injectés après le chargement (partials/header.html).
   ========================================================= */
(function () {
  'use strict';

  var COOKIE = 'googtrans';
  var SOURCE = 'fr';
  var TARGET = 'en';
  var SUPPORTED = ['fr', 'en'];
  var CACHE_KEY = 'artemis_i18n_en_v1';
  var API = 'https://translate.googleapis.com/translate_a/single';
  var MAX_BATCH_CHARS = 1400;
  var MAX_BATCH_ITEMS = 25;

  /* Éléments dont on ne traduit jamais le contenu. */
  var SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1, PRE: 1,
    SVG: 1, CANVAS: 1, IFRAME: 1, VIDEO: 1, AUDIO: 1, OBJECT: 1
  };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];

  /* --- Langue : cookie --------------------------------------------------- */

  function readLang() {
    var match = document.cookie.match(new RegExp('(?:^|;\\s*)' + COOKIE + '=([^;]*)'));
    if (!match) return SOURCE;
    var parts = decodeURIComponent(match[1]).split('/');
    var lang = (parts[2] || '').toLowerCase().slice(0, 2);
    return SUPPORTED.indexOf(lang) > -1 ? lang : SOURCE;
  }

  function writeCookie(value) {
    var host = location.hostname;
    var base = '; path=/; SameSite=Lax';
    document.cookie = COOKIE + '=' + value + base;
    if (host && host.indexOf('.') > -1) {
      document.cookie = COOKIE + '=' + value + base + '; domain=' + host;
      document.cookie = COOKIE + '=' + value + base + '; domain=.' + host;
    }
  }

  function clearCookie() {
    var host = location.hostname;
    var past = '; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax';
    document.cookie = COOKIE + '=' + past;
    if (host && host.indexOf('.') > -1) {
      document.cookie = COOKIE + '=; domain=' + host + past;
      document.cookie = COOKIE + '=; domain=.' + host + past;
    }
  }

  /* --- Interface --------------------------------------------------------- */

  function syncButtons() {
    var lang = readLang();
    var target = lang === 'fr' ? 'en' : 'fr';
    document.documentElement.setAttribute('lang', lang);
    var buttons = document.querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      var button = buttons[i];
      button.setAttribute('data-target', target);
      var label = button.querySelector('[data-lang-label]');
      if (label) label.textContent = target.toUpperCase();
      else button.textContent = target.toUpperCase();
      var text = target === 'en' ? 'Passer en anglais' : 'Switch to French';
      button.setAttribute('aria-label', text);
      button.setAttribute('title', text);
    }
  }

  function switchTo(lang) {
    if (SUPPORTED.indexOf(lang) === -1) return;
    if (lang === SOURCE) clearCookie();
    else writeCookie('/' + SOURCE + '/' + lang);
    location.reload();
  }

  /* --- Texte ------------------------------------------------------------- */

  function splitText(value) {
    var match = value.match(/^(\s*)([\s\S]*?)(\s*)$/);
    return {
      lead: match[1],
      core: match[2].replace(/\s+/g, ' '),
      trail: match[3]
    };
  }

  function translatable(core) {
    if (!core || core.length < 2) return false;
    if (!/[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/.test(core)) return false;
    if (/@|https?:\/\/|www\./i.test(core)) return false;
    if (/^[+()\d\s.\-]{6,}$/.test(core)) return false;
    return true;
  }

  function isExcluded(element) {
    return !!(element && element.closest &&
      element.closest('[translate="no"],[data-no-translate],.lang-switch,.sr-only'));
  }

  function collectTextNodes(root) {
    var nodes = [];
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var parent = node.parentElement;
        if (!parent || SKIP_TAGS[parent.tagName]) return NodeFilter.FILTER_REJECT;
        if (isExcluded(parent)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes;
  }

  function collectAttributes(root) {
    var items = [];
    var elements = root.querySelectorAll('[placeholder],[title],[aria-label],[alt]');
    for (var i = 0; i < elements.length; i++) {
      var element = elements[i];
      if (isExcluded(element)) continue;
      for (var j = 0; j < ATTRS.length; j++) {
        var name = ATTRS[j];
        if (!element.hasAttribute(name)) continue;
        var value = element.getAttribute(name);
        var parts = splitText(value);
        if (translatable(parts.core)) items.push({ element: element, attr: name, parts: parts });
      }
    }
    return items;
  }

  /* --- Cache ------------------------------------------------------------- */

  var cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { cache = {}; }

  function saveCache() {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) { /* quota */ }
  }

  /* --- Service de traduction -------------------------------------------- */

  function request(texts) {
    var url = API + '?client=gtx&sl=' + SOURCE + '&tl=' + TARGET + '&dt=t&q=' +
      encodeURIComponent(texts.join('\n'));
    return fetch(url).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (data) {
      var lines = (data[0] || []).map(function (segment) {
        return segment[0] || '';
      }).join('').split('\n');
      if (lines.length !== texts.length) throw new Error('Découpage inattendu');
      return lines;
    });
  }

  function translateBatch(texts) {
    return request(texts).catch(function () {
      // Repli : une requête par texte si le lot n'a pas pu être découpé.
      return Promise.all(texts.map(function (text) {
        return request([text]).then(function (lines) { return lines[0]; })
          .catch(function () { return null; });
      }));
    });
  }

  function makeBatches(coreList) {
    var batches = [];
    var current = [];
    var length = 0;
    for (var i = 0; i < coreList.length; i++) {
      var core = coreList[i];
      var size = core.length + 1;
      if (current.length && (length + size > MAX_BATCH_CHARS || current.length >= MAX_BATCH_ITEMS)) {
        batches.push(current);
        current = [];
        length = 0;
      }
      current.push(core);
      length += size;
    }
    if (current.length) batches.push(current);
    return batches;
  }

  /* Traduit une liste de textes et met le cache à jour. */
  function translateTexts(coreList) {
    var unique = [];
    var seen = {};
    for (var i = 0; i < coreList.length; i++) {
      if (!seen[coreList[i]]) { seen[coreList[i]] = true; unique.push(coreList[i]); }
    }
    var batches = makeBatches(unique);
    return batches.reduce(function (chain, batch) {
      return chain.then(function () {
        return translateBatch(batch).then(function (lines) {
          for (var j = 0; j < batch.length; j++) {
            if (lines[j] != null && lines[j] !== '') cache[batch[j]] = lines[j];
          }
          saveCache();
        });
      });
    }, Promise.resolve());
  }

  /* Nœuds déjà traités : évite de retraduire le texte anglais déjà affiché. */
  var doneNodes = window.WeakSet ? new WeakSet() : null;
  var doneAttrs = window.WeakMap ? new WeakMap() : null;

  /* Applique la traduction à une liste de nœuds texte. */
  function applyNodes(nodes) {
    var pending = [];
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (doneNodes && doneNodes.has(node)) continue;
      var parts = splitText(node.nodeValue);
      if (!translatable(parts.core)) continue;
      if (cache[parts.core]) {
        node.nodeValue = parts.lead + cache[parts.core] + parts.trail;
        if (doneNodes) doneNodes.add(node);
      } else {
        pending.push(parts.core);
      }
    }
    return pending;
  }

  function attrDone(element, name) {
    if (!doneAttrs) return false;
    var set = doneAttrs.get(element);
    return !!(set && set[name]);
  }

  function markAttr(element, name) {
    if (!doneAttrs) return;
    var set = doneAttrs.get(element);
    if (!set) { set = {}; doneAttrs.set(element, set); }
    set[name] = true;
  }

  function applyAttributes(items) {
    var pending = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (attrDone(item.element, item.attr)) continue;
      if (cache[item.parts.core]) {
        item.element.setAttribute(item.attr, item.parts.lead + cache[item.parts.core] + item.parts.trail);
        markAttr(item.element, item.attr);
      } else {
        pending.push(item.parts.core);
      }
    }
    return pending;
  }

  function applyCached(nodes, items) {
    applyNodes(nodes);
    applyAttributes(items);
  }

  var translating = false;
  var queued = false;

  function translateNow(root) {
    if (translating) { queued = true; return; }
    translating = true;
    var nodes = collectTextNodes(root || document.body);
    var items = collectAttributes(root || document.body);
    var pending = applyNodes(nodes).concat(applyAttributes(items));

    var done = function () {
      translating = false;
      if (queued) { queued = false; translateNow(root); }
    };

    if (!pending.length) { done(); return; }
    translateTexts(pending).then(function () {
      applyCached(nodes, items);
      done();
    }, done);
  }

  /* --- Nouveaux contenus (estimateur, panier…) -------------------------- */

  function watch() {
    if (!window.MutationObserver) return;
    var timer = null;
    var observer = new MutationObserver(function (mutations) {
      if (translating) { queued = true; return; }
      var root = null;
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].addedNodes && mutations[i].addedNodes.length) { root = document.body; break; }
      }
      if (!root) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(function () { translateNow(document.body); }, 350);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  /* --- Démarrage --------------------------------------------------------- */

  function whenReady(callback) {
    var pending = 2;
    var finished = false;
    function tick() {
      if (finished) return;
      if (--pending > 0) return;
      finished = true;
      callback();
    }
    if (document.readyState === 'complete') tick();
    else window.addEventListener('load', tick, { once: true });

    if (window.__partialsLoaded) tick();
    else document.addEventListener('partials:loaded', tick, { once: true });

    window.setTimeout(function () {
      if (finished) return;
      finished = true;
      callback();
    }, 4000);
  }

  function boot() {
    syncButtons();
    if (readLang() === TARGET) {
      translateNow(document.body);
      watch();
      // Deux passes de rattrapage : contenus affichés par un script
      // (produits, estimateur) juste après le chargement.
      window.setTimeout(function () { translateNow(document.body); }, 1500);
      window.setTimeout(function () { translateNow(document.body); }, 5000);
    }
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest ? event.target.closest('[data-lang-toggle]') : null;
    if (!button) return;
    event.preventDefault();
    switchTo(button.getAttribute('data-target') || (readLang() === 'fr' ? 'en' : 'fr'));
  });

  document.addEventListener('partials:loaded', syncButtons);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { whenReady(boot); });
  } else {
    whenReady(boot);
  }
})();
