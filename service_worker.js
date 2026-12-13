---
layout: null
---
// Define the name of the current cache
var APP_PREFIX = 'LmntnPrjcts_';
var VERSION = '{{ site.time | date: "%Y%m%d%H%M%S" }}';
var SITE_CACHE = APP_PREFIX + VERSION;
{%- assign vestige_chapters = site.vestige | where_exp: "item", "item.is_index != true" | sort: "chapter" %}
var URLS = [
  '/',
  '/vestige/',
  '/obfuscation/',
  '/offline.html',
  '/assets/css/style.css?v={{ "/assets/css/style.css" | asset_hash }}',
  '/assets/css/chapter.css?v={{ "/assets/css/chapter.css" | asset_hash }}',
  '/assets/js/script.js?v={{ "/assets/js/script.js" | asset_hash }}',
  '/assets/fonts/roboto-latin.woff2',
  '/assets/fonts/reenie-beanie-400-latin.woff2',
  '/assets/images/logo84.webp',
  '/assets/images/logo128.png',
  '/assets/images/favicon.ico'{% for post in vestige_chapters %},
  '{{ post.url }}'{% endfor %}
];

// The install event
self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SITE_CACHE).then(function(cache) {
      return cache.addAll(URLS);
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
            return cached || caches.match('/offline.html');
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
