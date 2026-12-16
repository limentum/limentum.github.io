---
layout: null
---
// Define the name of the current cache
var APP_PREFIX = 'LmntnPrjcts_';
{%- assign vestige_chapters = site.vestige | where_exp: "item", "item.is_index != true" | sort: "chapter" -%}
{%- capture cache_fingerprint -%}
{{ '/assets/css/style.css' | asset_hash }}|{{ '/assets/css/chapter.css' | asset_hash }}|{{ '/assets/js/script.js' | asset_hash }}|{{ '/assets/fonts/roboto-latin.woff2' | asset_hash }}|{{ '/assets/fonts/reenie-beanie-400-latin.woff2' | asset_hash }}|{{ '/assets/images/logo84.webp' | asset_hash }}|{{ '/assets/images/logo128.png' | asset_hash }}|{{ '/assets/images/favicon.ico' | asset_hash }}|{{ '/index.md' | asset_hash }}|{{ '/_vestige/index.html' | asset_hash }}|{{ '/obfuscation/index.html' | asset_hash }}|{{ '/offline.html' | asset_hash }}|{{ '/_layouts/default.html' | asset_hash }}|{{ '/_layouts/vestige.html' | asset_hash }}|{{ '/_includes/head.html' | asset_hash }}|{{ '/_includes/header.html' | asset_hash }}|{{ '/_includes/footer.html' | asset_hash }}{% for post in vestige_chapters %}|{{ post.url }}:{{ post.relative_path | asset_hash }}{% endfor %}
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

// The install event
self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SITE_CACHE).then(function(cache) {
      return cache.addAll(CORE_URLS).then(function() {
        return Promise.all(
          CHAPTER_URLS.map(function(url) {
            return cache.add(url).catch(function() {});
          })
        );
      });
    })
  );
});

// The fetch event
self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;
  var requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(function(networkResponse) {
          if (networkResponse && networkResponse.ok) {
            var responseClone = networkResponse.clone();
            caches.open(SITE_CACHE).then(function(cache) {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(function() {
          return caches.match(event.request).then(function(cached) {
            return cached || caches.match('{{ "/offline.html" | relative_url }}');
          });
        })
    );
    return;
  }

  event.respondWith(
    caches.open(SITE_CACHE).then(function(cache) {
      return cache.match(event.request).then(function(cachedResponse) {
        var fetchPromise = fetch(event.request).then(function(networkResponse) {
          if (networkResponse && networkResponse.ok) {
            cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        });
        if (cachedResponse) {
          fetchPromise.catch(function() {});
          return cachedResponse;
        }
        return fetchPromise;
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
