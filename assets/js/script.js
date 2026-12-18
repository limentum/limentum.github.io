const serviceWorkerUrl = (document.currentScript && document.currentScript.dataset.serviceWorker) || '/service_worker.js';

if ('serviceWorker' in navigator) {
	window.addEventListener('load', async function() {
		try {
			await navigator.serviceWorker.register(serviceWorkerUrl);
		} catch (err) {
			console.warn('ServiceWorker registration failed: ', err);
		}
	});
}

document.addEventListener('DOMContentLoaded', function() {
	const root = document.documentElement;
	const siteHeader = document.getElementById('siteHeader');
	const menuToggle = document.getElementById('menuToggle');
	const menuBackdrop = document.querySelector('.menu-backdrop');
	const headerNav = document.getElementById('headerNav');
	const themeToggle = document.getElementById('themeToggle');
	const readerSettingsToggle = document.getElementById('readerSettingsToggle');
	const readerSettingsMenu = document.getElementById('readerSettingsMenu');
	const readerSettingsReset = document.getElementById('readerSettingsReset');

	function setReaderMenuOpen(isOpen) {
		if (!readerSettingsToggle || !readerSettingsMenu) return;
		readerSettingsMenu.hidden = !isOpen;
		readerSettingsToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
	}

	function setMenuOpen(isOpen) {
		if (!siteHeader || !menuToggle) return;
		if (isOpen) {
			setReaderMenuOpen(false);
		}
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
			iframe.className = 'bandcamp-player';
			iframe.title = title;
			iframe.src = src;
			iframe.allow = 'autoplay';

			const fallbackLink = wrap.querySelector('.bandcamp-fallback-link');
			const fallbackHref = button.getAttribute('data-fallback-url') || (fallbackLink && fallbackLink.getAttribute('href'));
			if (fallbackHref) {
				const fallback = document.createElement('a');
				fallback.href = fallbackHref;
				fallback.textContent = title;
				iframe.appendChild(fallback);
			}

			wrap.replaceChildren(iframe);
		});
	});

	const VESTIGE_STORAGE_KEY = 'vestige:lastRead';
	const READER_SETTINGS_KEY = 'readerSettings';
	const READER_DEFAULTS = { font: 'sans', size: 'md', width: 'medium' };
	const READER_VALID = {
		font: ['sans', 'serif'],
		size: ['sm', 'md', 'lg', 'xl'],
		width: ['narrow', 'medium', 'wide']
	};

	function getSavedReaderSettings() {
		try {
			const raw = localStorage.getItem(READER_SETTINGS_KEY);
			if (!raw) return null;
			const parsed = JSON.parse(raw);
			return parsed && typeof parsed === 'object' ? parsed : null;
		} catch (e) {
			return null;
		}
	}

	function normalizeReaderSettings(raw) {
		const settings = {
			font: READER_DEFAULTS.font,
			size: READER_DEFAULTS.size,
			width: READER_DEFAULTS.width
		};
		if (!raw) return settings;
		if (READER_VALID.font.indexOf(raw.font) !== -1) settings.font = raw.font;
		if (READER_VALID.size.indexOf(raw.size) !== -1) settings.size = raw.size;
		if (READER_VALID.width.indexOf(raw.width) !== -1) settings.width = raw.width;
		return settings;
	}

	function applyReaderSettings(settings) {
		if (settings.font === READER_DEFAULTS.font) {
			root.removeAttribute('data-reader-font');
		} else {
			root.setAttribute('data-reader-font', settings.font);
		}
		if (settings.size === READER_DEFAULTS.size) {
			root.removeAttribute('data-reader-size');
		} else {
			root.setAttribute('data-reader-size', settings.size);
		}
		if (settings.width === READER_DEFAULTS.width) {
			root.removeAttribute('data-reader-width');
		} else {
			root.setAttribute('data-reader-width', settings.width);
		}

		if (readerSettingsMenu) {
			readerSettingsMenu.querySelectorAll('[data-reader-setting]').forEach(function(btn) {
				const key = btn.getAttribute('data-reader-setting');
				const val = btn.getAttribute('data-reader-value');
				btn.setAttribute('aria-pressed', settings[key] === val ? 'true' : 'false');
			});
		}
	}

	let currentReaderSettings = normalizeReaderSettings(getSavedReaderSettings());
	applyReaderSettings(currentReaderSettings);

	let scheduleReadingProgressUpdate = function() {};

	if (readerSettingsToggle && readerSettingsMenu) {
		readerSettingsToggle.addEventListener('click', function(event) {
			event.stopPropagation();
			const nextOpen = readerSettingsMenu.hidden;
			if (nextOpen && siteHeader && siteHeader.classList.contains('menu-open')) {
				setMenuOpen(false);
			}
			setReaderMenuOpen(nextOpen);
		});

		readerSettingsMenu.querySelectorAll('[data-reader-setting]').forEach(function(btn) {
			btn.addEventListener('click', function() {
				const key = btn.getAttribute('data-reader-setting');
				const val = btn.getAttribute('data-reader-value');
				if (!READER_VALID[key] || READER_VALID[key].indexOf(val) === -1) return;
				currentReaderSettings[key] = val;
				applyReaderSettings(currentReaderSettings);
				try {
					localStorage.setItem(READER_SETTINGS_KEY, JSON.stringify(currentReaderSettings));
				} catch (e) {}
				scheduleReadingProgressUpdate();
			});
		});

		if (readerSettingsReset) {
			readerSettingsReset.addEventListener('click', function() {
				currentReaderSettings = {
					font: READER_DEFAULTS.font,
					size: READER_DEFAULTS.size,
					width: READER_DEFAULTS.width
				};
				applyReaderSettings(currentReaderSettings);
				try {
					localStorage.removeItem(READER_SETTINGS_KEY);
				} catch (e) {}
				scheduleReadingProgressUpdate();
			});
		}

		document.addEventListener('click', function(event) {
			if (readerSettingsMenu.hidden) return;
			if (readerSettingsMenu.contains(event.target) || readerSettingsToggle.contains(event.target)) return;
			setReaderMenuOpen(false);
		});

		document.addEventListener('keydown', function(event) {
			if (event.key === 'Escape' && !readerSettingsMenu.hidden) {
				setReaderMenuOpen(false);
				readerSettingsToggle.focus();
			}
		});
	}

	function getScrollProgress() {
		const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
		const ratio = window.scrollY / maxScroll;
		if (!isFinite(ratio) || ratio < 0) return 0;
		if (ratio > 1) return 1;
		return ratio;
	}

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
		const chapterAttr = vestigeArticle.getAttribute('data-vestige-chapter') || '';
		const titleAttr = vestigeArticle.getAttribute('data-vestige-title') || '';
		const totalMinutes = parseInt(vestigeArticle.getAttribute('data-reading-minutes') || '0', 10);
		const progressBar = document.querySelector('#readingProgress .reading-progress-bar');
		const readingTimeEl = vestigeArticle.querySelector('.reading-time');
		const footerStatusEl = document.getElementById('footerReadingStatus');

		let progressRaf = 0;
		function updateReadingProgress() {
			progressRaf = 0;
			const progress = getScrollProgress();
			if (progressBar) {
				progressBar.style.transform = 'scaleX(' + progress.toFixed(4) + ')';
			}
			if (totalMinutes > 0) {
				if (progress <= 0.01) {
					if (readingTimeEl) readingTimeEl.textContent = totalMinutes + ' min read';
					if (footerStatusEl) footerStatusEl.textContent = '';
				} else if (progress >= 0.99) {
					if (readingTimeEl) readingTimeEl.textContent = 'Finished';
					if (footerStatusEl) footerStatusEl.textContent = 'End of chapter';
				} else {
					const remaining = Math.max(1, Math.ceil(totalMinutes * (1 - progress)));
					const label = '~' + remaining + ' min left';
					if (readingTimeEl) readingTimeEl.textContent = label;
					if (footerStatusEl) footerStatusEl.textContent = label;
				}
			}
		}

		scheduleReadingProgressUpdate = function() {
			if (!progressRaf) {
				progressRaf = window.requestAnimationFrame(updateReadingProgress);
			}
		};

		if (url) {
			const saved = getVestigeLastRead();
			const isSameChapter = saved && typeof saved.url === 'string' && normalizePath(saved.url) === normalizePath(url);
			const shouldResume = window.location.hash === '#resume' &&
				isSameChapter &&
				typeof saved.scroll === 'number' &&
				saved.scroll > 0.01 &&
				saved.scroll < 0.995;

			let pendingRestoreScroll = shouldResume ? saved.scroll : null;
			let userScrolledAfterLoad = false;

			function jumpToScrollFraction(fraction) {
				const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
				const targetY = Math.round(maxScroll * fraction);
				window.scrollTo({ top: targetY, behavior: 'instant' });
			}

			if (shouldResume) {
				jumpToScrollFraction(saved.scroll);
				if (window.history && typeof window.history.replaceState === 'function') {
					window.history.replaceState(null, '', window.location.pathname + window.location.search);
				}
				if (document.fonts && document.fonts.ready) {
					document.fonts.ready.then(function() {
						if (!userScrolledAfterLoad && pendingRestoreScroll !== null) {
							jumpToScrollFraction(pendingRestoreScroll);
							scheduleReadingProgressUpdate();
						}
					});
				}
			}

			function persistProgress(scrollFraction) {
				const value = typeof scrollFraction === 'number' ? scrollFraction : getScrollProgress();
				saveVestigeLastRead({
					url: url,
					chapter: chapterAttr,
					title: titleAttr,
					scroll: Number(value.toFixed(4)),
					updatedAt: Date.now()
				});
			}

			persistProgress(shouldResume ? saved.scroll : getScrollProgress());

			let lastSaveTime = Date.now();
			let saveTimer = null;

			function handleScrollSave() {
				pendingRestoreScroll = null;
				userScrolledAfterLoad = true;
				const now = Date.now();
				if (now - lastSaveTime >= 500) {
					lastSaveTime = now;
					persistProgress();
				} else if (!saveTimer) {
					saveTimer = setTimeout(function() {
						saveTimer = null;
						lastSaveTime = Date.now();
						persistProgress();
					}, 500 - (now - lastSaveTime));
				}
			}

			window.addEventListener('scroll', function() {
				scheduleReadingProgressUpdate();
				handleScrollSave();
			}, { passive: true });

			window.addEventListener('resize', scheduleReadingProgressUpdate, { passive: true });

			document.addEventListener('visibilitychange', function() {
				if (document.visibilityState === 'hidden') {
					if (saveTimer) {
						clearTimeout(saveTimer);
						saveTimer = null;
					}
					persistProgress();
				}
			});

			window.addEventListener('pagehide', function() {
				if (saveTimer) {
					clearTimeout(saveTimer);
					saveTimer = null;
				}
				persistProgress();
			});
		}

		updateReadingProgress();
	}

	document.addEventListener('keydown', function(event) {
		if (event.defaultPrevented) return;
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		if (siteHeader && siteHeader.classList.contains('menu-open')) return;
		if (readerSettingsMenu && !readerSettingsMenu.hidden) return;

		const target = event.target;
		if (target && target.nodeType === 1) {
			if (target.isContentEditable) return;
			if (target.closest('input, textarea, select, [contenteditable], [role="textbox"], [role="slider"]')) {
				return;
			}
		}

		const rel = event.key === 'ArrowLeft' ? 'prev' : 'next';
		const navTarget = document.querySelector('a[rel="' + rel + '"]') || document.querySelector('link[rel="' + rel + '"]');
		if (navTarget && navTarget.href) {
			window.location.href = navTarget.href;
		}
	});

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
		const scrollFraction = typeof saved.scroll === 'number' && isFinite(saved.scroll) ? saved.scroll : 0;
		const label = chapterNum ? 'Ch. ' + chapterNum + ': ' + chapterTitle : chapterTitle;
		continueChapter.textContent = scrollFraction >= 0.02
			? label + ' \u00b7 ' + Math.round(scrollFraction * 100) + '%'
			: label;
		continueLink.setAttribute(
			'href',
			matchedLink.getAttribute('href') + (scrollFraction > 0.01 ? '#resume' : '')
		);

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
