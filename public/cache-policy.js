// Política de cache offline do Meu Plantão (A-05), carregada pelo service worker (`importScripts`) e testada no Vitest
// (src/lib/pwa/cachePolicy.test.ts). Regra de ouro: o app guarda no aparelho SÓ o que é público e igual para todo mundo
// (assets estáticos com hash, ícones e a página offline). Nada de HTML de página logada, `/api/**`, `/auth/**`, RSC
// nem respostas do Supabase (outra origem): numa escala de plantão compartilhada o aparelho pode ser de outra pessoa.

(function (root) {
  var CACHE_PREFIX = 'meu-plantao-';
  /** Mude a versão para descartar o cache antigo no próximo `activate`. */
  var CACHE_VERSION = 'v1';
  var STATIC_CACHE = CACHE_PREFIX + 'static-' + CACHE_VERSION;
  var OFFLINE_URL = '/offline.html';
  /** Baixados na instalação do service worker. */
  var PRECACHE = [OFFLINE_URL, '/icon-192.png', '/icon-512.png', '/icon.svg', '/apple-touch-icon.png'];
  /** Arquivos com hash no nome (JS, CSS, fontes): trocam de URL a cada build, então cache-first é seguro. */
  var STATIC_PREFIXES = ['/_next/static/'];

  /**
   * Como tratar uma requisição: 'static' (cache primeiro), 'navigate' (rede; sem rede, página offline) ou 'bypass'
   * (o service worker nem encosta: vai direto para a rede). `req`: { url, method, mode, origin }.
   */
  function classify(req) {
    if (req.method !== 'GET') return 'bypass';
    var url = new URL(req.url);
    if (url.origin !== req.origin) return 'bypass';
    if (req.mode === 'navigate') return 'navigate';
    if (PRECACHE.indexOf(url.pathname) !== -1) return 'static';
    for (var i = 0; i < STATIC_PREFIXES.length; i++) {
      if (url.pathname.indexOf(STATIC_PREFIXES[i]) === 0) return 'static';
    }
    return 'bypass';
  }

  /** Caches do app de versões anteriores (apagados no `activate`); caches de outros donos não são tocados. */
  function isStaleCache(name) {
    return name.indexOf(CACHE_PREFIX) === 0 && name !== STATIC_CACHE;
  }

  var policy = {
    STATIC_CACHE: STATIC_CACHE,
    OFFLINE_URL: OFFLINE_URL,
    PRECACHE: PRECACHE,
    classify: classify,
    isStaleCache: isStaleCache,
  };
  root.MP_CACHE_POLICY = policy;
  if (typeof module !== 'undefined' && module.exports) module.exports = policy;
})(typeof self !== 'undefined' ? self : globalThis);
