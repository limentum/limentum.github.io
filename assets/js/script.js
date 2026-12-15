if ('serviceWorker' in navigator) {
	window.addEventListener('load', async function() {
		try {
			const registration = await navigator.serviceWorker.register('/service_worker.js');
			console.log('ServiceWorker registration successful with scope: ', registration.scope);
		} catch (err) {
			console.log('ServiceWorker registration failed: ', err);
		}
	});
}

document.addEventListener('DOMContentLoaded', function() {
	const root = document.documentElement;
	const logo = document.getElementById('logo');
	const siteHeader = document.getElementById('siteHeader');
	const menuToggle = document.getElementById('menuToggle');
	const menuBackdrop = document.querySelector('.menu-backdrop');
	const headerNav = document.getElementById('headerNav');
	const themeToggle = document.getElementById('themeToggle');

	if (logo) {
		logo.addEventListener('contextmenu', function(e) {
			e.preventDefault();
		});
		logo.addEventListener('dragstart', function(e) {
			e.preventDefault();
		});
	}

	function setMenuOpen(isOpen) {
		if (!siteHeader || !menuToggle) return;
		siteHeader.classList.toggle('menu-open', isOpen);
		menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
		menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
	}

	if (siteHeader && menuToggle) {
		menuToggle.addEventListener('click', function() {
			setMenuOpen(!siteHeader.classList.contains('menu-open'));
		});

		if (menuBackdrop) {
			menuBackdrop.addEventListener('click', function() {
				setMenuOpen(false);
			});
		}

		document.addEventListener('keydown', function(e) {
			if (e.key === 'Escape' && siteHeader.classList.contains('menu-open')) {
				setMenuOpen(false);
				menuToggle.focus();
			}
		});

		window.addEventListener('resize', function() {
			if (window.innerWidth > 820 && siteHeader.classList.contains('menu-open')) {
				setMenuOpen(false);
			}
		});

		if (headerNav) {
			headerNav.querySelectorAll('a').forEach(function(link) {
				link.addEventListener('click', function() {
					if (siteHeader.classList.contains('menu-open')) {
						setMenuOpen(false);
					}
				});
			});
		}
	}

	function getSavedTheme() {
		try {
			return localStorage.getItem('theme');
		} catch (e) {
			return null;
		}
	}

	function saveTheme(theme) {
		try {
			localStorage.setItem('theme', theme);
		} catch (e) {}
	}

	function syncThemeButton(isLight) {
		if (!themeToggle) return;
		themeToggle.setAttribute('aria-pressed', isLight ? 'true' : 'false');
		themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
	}

	syncThemeButton(root.classList.contains('light-mode'));

	if (themeToggle) {
		themeToggle.addEventListener('click', function(event) {
			event.preventDefault();
			const isLight = root.classList.toggle('light-mode');
			saveTheme(isLight ? 'light' : 'dark');
			syncThemeButton(isLight);
		});
	}

	if (window.matchMedia) {
		const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: light)');
		colorSchemeQuery.addEventListener('change', function(event) {
			if (getSavedTheme()) return;
			root.classList.toggle('light-mode', event.matches);
			syncThemeButton(event.matches);
		});
	}

	document.querySelectorAll('.bandcamp-load-btn').forEach(function(button) {
		button.addEventListener('click', function() {
			const src = button.getAttribute('data-embed-src');
			const title = button.getAttribute('data-embed-title') || 'Bandcamp audio player';
			const wrap = button.closest('.bandcamp-wrap');
			if (!src || !wrap) return;

			const iframe = document.createElement('iframe');
			iframe.id = 'bandcampPlayer';
			iframe.title = title;
			iframe.src = src;
			iframe.allow = 'autoplay';

			const fallback = document.createElement('a');
			fallback.href = 'https://limentum.bandcamp.com/album/vestige';
			fallback.textContent = 'Vestige by Limentum';
			iframe.appendChild(fallback);

			wrap.replaceChildren(iframe);
		});
	});

	const VESTIGE_STORAGE_KEY = 'vestige:lastRead';

	function normalizePath(href) {
		if (!href || typeof href !== 'string') return '';
		try {
			const pathname = new URL(href, window.location.origin).pathname;
			return pathname.replace(/\/+$/, '') || '/';
		} catch (e) {
			return '';
		}
	}

	function getVestigeLastRead() {
		try {
			const raw = localStorage.getItem(VESTIGE_STORAGE_KEY);
			if (!raw) return null;
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' ? parsed : null;
		} catch (e) {
			return null;
		}
	}

	function saveVestigeLastRead(data) {
		try {
			localStorage.setItem(VESTIGE_STORAGE_KEY, JSON.stringify(data));
		} catch (e) {}
	}

	function clearVestigeLastRead() {
		try {
			localStorage.removeItem(VESTIGE_STORAGE_KEY);
		} catch (e) {}
	}

	const vestigeArticle = document.querySelector('article[data-vestige-url]');
	if (vestigeArticle) {
		const url = vestigeArticle.getAttribute('data-vestige-url');
		if (url) {
			saveVestigeLastRead({
				url: url,
				chapter: vestigeArticle.getAttribute('data-vestige-chapter') || '',
				title: vestigeArticle.getAttribute('data-vestige-title') || '',
				updatedAt: Date.now()
			});
		}
	}

	const continueBanner = document.getElementById('continueReading');
	const continueChapter = document.getElementById('continueReadingChapter');
	const continueLink = document.getElementById('continueReadingLink');
	const clearContinueBtn = document.getElementById('clearContinueReading');
	const tocNav = document.getElementById('tableOfContents');

	function renderContinueReading() {
		if (!continueBanner || !continueChapter || !continueLink || !tocNav) return;

		tocNav.querySelectorAll('tbody tr.is-last-read').forEach(function(row) {
			row.classList.remove('is-last-read');
		});
		tocNav.querySelectorAll('.toc-last-read-badge').forEach(function(badge) {
			badge.remove();
		});

		const saved = getVestigeLastRead();
		if (!saved || typeof saved.url !== 'string') {
			continueBanner.hidden = true;
			return;
		}

		const savedPath = normalizePath(saved.url);
		if (!savedPath) {
			continueBanner.hidden = true;
			return;
		}

		let matchedRow = null;
		let matchedLink = null;
		tocNav.querySelectorAll('tbody tr').forEach(function(row) {
			if (matchedRow) return;
			const link = row.querySelector('a[href]');
			if (!link) return;
			if (normalizePath(link.getAttribute('href')) === savedPath) {
				matchedRow = row;
				matchedLink = link;
			}
		});

		if (!matchedRow || !matchedLink) {
			continueBanner.hidden = true;
			return;
		}

		const chapterNum = (matchedRow.dataset.vestigeChapter || '').trim();
		const chapterTitle = (matchedRow.dataset.vestigeTitle || matchedLink.textContent || '').trim();
		continueChapter.textContent = chapterNum ? 'Ch. ' + chapterNum + ': ' + chapterTitle : chapterTitle;
		continueLink.setAttribute('href', matchedLink.getAttribute('href'));

		matchedRow.classList.add('is-last-read');
		const badge = document.createElement('span');
		badge.className = 'toc-last-read-badge';
		badge.textContent = 'Last read';
		matchedLink.appendChild(badge);

		continueBanner.hidden = false;
	}

	if (continueBanner && continueChapter && continueLink && tocNav) {
		if (clearContinueBtn) {
			clearContinueBtn.addEventListener('click', function() {
				clearVestigeLastRead();
				renderContinueReading();
			});
		}

		renderContinueReading();
		window.addEventListener('pageshow', function(event) {
			if (event.persisted) {
				renderContinueReading();
			}
		});
	}
});
