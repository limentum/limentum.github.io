---
layout: null
---
// Define the name of the current cache
var APP_PREFIX = 'LmntnPrjcts_';
{%- assign vestige_chapters = site.vestige | where_exp: "item", "item.is_index != true" | sort: "chapter" -%}
{%- capture cache_fingerprint -%}
{{ '/assets/css/style.css' | asset_hash }}|{{ '/assets/css/chapter.css' | asset_hash }}|{{ '/assets/js/script.js' | asset_hash }}|{{ '/assets/fonts/roboto-latin.woff2' | asset_hash }}|{{ '/assets/fonts/reenie-beanie-400-latin.woff2' | asset_hash }}|{{ '/assets/images/logo84.webp' | asset_hash }}|{{ '/assets/images/logo128.png' | asset_hash }}|{{ '/assets/images/logo192.png' | asset_hash }}|{{ '/assets/images/favicon.ico' | asset_hash }}|{{ '/_config.yml' | asset_hash }}|{{ '/manifest.json' | asset_hash }}|{{ '/index.md' | asset_hash }}|{{ '/_vestige/index.html' | asset_hash }}|{{ '/obfuscation/index.html' | asset_hash }}|{{ '/offline.html' | asset_hash }}|{{ '/_layouts/default.html' | asset_hash }}|{{ '/_layouts/vestige.html' | asset_hash }}|{{ '/_includes/head.html' | asset_hash }}|{{ '/_includes/header.html' | asset_hash }}|{{ '/_includes/footer.html' | asset_hash }}|{{ '/_includes/breadcrumb.html' | asset_hash }}|{{ '/_includes/chapter-date.html' | asset_hash }}|{{ '/_includes/reading-time.html' | asset_hash }}{% for post in vestige_chapters %}|{{ post.url }}:{{ post.relative_path | asset_hash }}{% endfor %}
{%- endcapture -%}
var VERSION = '{{ cache_fingerprint | content_hash }}';
var SITE_CACHE = APP_PREFIX + VERSION;
var CORE_URLS = [
  '{{ "/" | relative_url }}',
  '{{ "/vestige/" | relative_url }}',
  '{{ "/obfuscation/" | relative_url }}',
  '{{ "/offline.html" | relative_url }}',
  '{{ "/assets/css/style.css" | relative_url }}?v={{ "/assets/css/style.css" | asset_hash }}',
  '{{ "/assets/css/chapter.css" | relative_url }}?v={{ "/assets/css/chapter.css" | asset_hash }}',
  '{{ "/assets/js/script.js" | relative_url }}?v={{ "/assets/js/script.js" | asset_hash }}',
  '{{ "/assets/fonts/roboto-latin.woff2" | relative_url }}',
  '{{ "/assets/fonts/reenie-beanie-400-latin.woff2" | relative_url }}',
  '{{ "/assets/images/logo84.webp" | relative_url }}',
  '{{ "/assets/images/logo128.png" | relative_url }}',
  '{{ "/assets/images/favicon.ico" | relative_url }}'
];
var CHAPTER_URLS = [{% for post in vestige_chapters %}
  '{{ post.url | relative_url }}'{% unless forloop.last %},{% endunless %}{% endfor %}
];
var OFFLINE_URL = '{{ "/offline.html" | relative_url }}';
var INDEX_TTL = 5 * 60 * 1000;            // 5 minutes for index and feed pages
var PAGE_TTL = 24 * 60 * 60 * 1000;       // 24 hours for chapters and other pages
var ASSET_TTL = 7 * 24 * 60 * 60 * 1000;  // 7 days for unversioned static assets
var NETWORK_TIMEOUT = 3000;               // 3s fallback timeout when a cached page exists
var MAX_CLOCK_SKEW = 5 * 60 * 1000;       // Tolerate up to 5 min client/server clock skew

function isOnline() {
  return self.navigator.onLine !== false;
}

function isFresh(response, maxAgeMs) {
  if (!response) return false;
  var dateHeader = response.headers.get('date');
  if (!dateHeader) return false;
  var age = Date.now() - Date.parse(dateHeader);
  return age > -MAX_CLOCK_SKEW && age < maxAgeMs;
}

function fetchAndCache(cache, request, timeoutMs) {
  var controller = typeof AbortController !== 'undefined' && timeoutMs
    ? new AbortController()
    : null;
  var timer = controller
    ? setTimeout(function() { controller.abort(); }, timeoutMs)
    : null;

  return fetch(request.url, {
    cache: 'no-cache',
    redirect: request.redirect,
    signal: controller ? controller.signal : undefined
  }).then(function(networkResponse) {
    if (timer) clearTimeout(timer);
    if (networkResponse && networkResponse.ok && !networkResponse.redirected) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  }, function(err) {
    if (timer) clearTimeout(timer);
    throw err;
  });
}

function matchPage(cache, request) {
  return cache.match(request).then(function(cached) {
    return cached || cache.match(request, { ignoreSearch: true });
  });
}

// The install event
self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SITE_CACHE).then(function(cache) {
      var coreRequests = CORE_URLS.map(function(url) {
        return new Request(url, { cache: 'no-cache' });
      });
      return cache.addAll(coreRequests).then(function() {
        return Promise.all(
          CHAPTER_URLS.map(function(url) {
            return cache.add(new Request(url, { cache: 'no-cache' })).catch(function() {});
          })
        );
      });
    })
  );
});

// The fetch event
self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;
  if (event.request.cache === 'only-if-cached' && event.request.mode !== 'same-origin') return;
  var requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  if (requestUrl.pathname === '{{ "/service_worker.js" | relative_url }}') return;

  if (event.request.mode === 'navigate') {
    var isIndex = requestUrl.pathname.endsWith('/') || requestUrl.pathname.endsWith('.xml');
    var pageTtl = isIndex ? INDEX_TTL : PAGE_TTL;
    var isReload = event.request.cache === 'reload' || event.request.cache === 'no-cache';

    event.respondWith(
      caches.open(SITE_CACHE).then(function(cache) {
        return matchPage(cache, event.request).then(function(cachedResponse) {
          if (cachedResponse && (!isOnline() || (!isReload && isFresh(cachedResponse, pageTtl)))) {
            return cachedResponse;
          }
          return fetchAndCache(cache, event.request, cachedResponse ? NETWORK_TIMEOUT : 0)
            .catch(function() {
              return cachedResponse || cache.match(OFFLINE_URL);
            });
        });
      })
    );
    return;
  }

  var isVersionedAsset = requestUrl.searchParams.has('v');
  event.respondWith(
    caches.open(SITE_CACHE).then(function(cache) {
      return cache.match(event.request).then(function(cachedResponse) {
        if (cachedResponse) {
          if (!isVersionedAsset && isOnline() && !isFresh(cachedResponse, ASSET_TTL)) {
            event.waitUntil(fetchAndCache(cache, event.request, 0).catch(function() {}));
          }
          return cachedResponse;
        }
        return fetchAndCache(cache, event.request, 0);
      });
    })
  );
});

// The activate event
self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName.startsWith(APP_PREFIX) && cacheName !== SITE_CACHE) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});
