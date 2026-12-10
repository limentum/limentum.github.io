// Define the name of the current cache
var APP_PREFIX = 'LmntnPrjcts_';
var VERSION = 'v_06';
var SITE_CACHE = APP_PREFIX + VERSION;
var URLS = [
  '/index.html',
  '/assets/css/style.min.css',
  '/assets/css/chapter.min.css',
  '/vestige/index.html',
  '/assets/images/logo.webp',
  '/assets/images/logo512.png',
  '/assets/images/favicon.ico',
  '/assets/js/async.js',
  '/assets/js/script.js'
];

// The install event
self.addEventListener('install', function(event) {
  self.skipWaiting();
  event.waitUntil(
    fetch('/vestige.json')
      .then(response => response.json())
      .then(data => {
        var allUrls = URLS.concat(data);
        return caches.open(SITE_CACHE).then(function(cache) {
          return cache.addAll(allUrls);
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
          return caches.match(event.request);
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
        return cachedResponse || fetchPromise;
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
