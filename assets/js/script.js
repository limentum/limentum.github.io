const serviceWorkerUrl = document.currentScript?.dataset.serviceWorker || '/service_worker.js';

if ('serviceWorker' in navigator) {
	window.addEventListener('load', () => {
		navigator.serviceWorker.register(serviceWorkerUrl).catch((err) => {
			console.warn('ServiceWorker registration failed: ', err);
		});
	});
}

document.addEventListener('DOMContentLoaded', () => {
	const root = document.documentElement;
	const siteHeader = document.getElementById('siteHeader');
	const menuToggle = document.getElementById('menuToggle');
	const menuBackdrop = document.querySelector('.menu-backdrop');
	const headerNav = document.getElementById('headerNav');
	const themeToggle = document.getElementById('themeToggle');
	const readerSettingsToggle = document.getElementById('readerSettingsToggle');
	const readerSettingsMenu = document.getElementById('readerSettingsMenu');

	function readStorage(key) {
		try {
			return localStorage.getItem(key);
		} catch {
			return null;
		}
	}

	function writeStorage(key, value) {
		try {
			if (value === null) {
				localStorage.removeItem(key);
			} else {
				localStorage.setItem(key, value);
			}
		} catch { }
	}

	function readJson(key) {
		try {
			const parsed = JSON.parse(localStorage.getItem(key));
			return parsed && typeof parsed === 'object' ? parsed : null;
		} catch {
			return null;
		}
	}

	function setReaderMenuOpen(isOpen) {
		if (!readerSettingsToggle || !readerSettingsMenu) return;
		readerSettingsMenu.hidden = !isOpen;
		readerSettingsToggle.setAttribute('aria-expanded', String(isOpen));
	}

	function setMenuOpen(isOpen) {
		if (!siteHeader || !menuToggle) return;
		if (isOpen) {
			setReaderMenuOpen(false);
		}
		siteHeader.classList.toggle('menu-open', isOpen);
		menuToggle.setAttribute('aria-expanded', String(isOpen));
		menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
	}

	if (siteHeader && menuToggle) {
		menuToggle.addEventListener('click', () => {
			setMenuOpen(!siteHeader.classList.contains('menu-open'));
		});

		menuBackdrop?.addEventListener('click', () => {
			setMenuOpen(false);
		});

		window.matchMedia?.('(max-width: 820px)').addEventListener('change', (event) => {
			if (!event.matches && siteHeader.classList.contains('menu-open')) {
				setMenuOpen(false);
			}
		});

		headerNav?.querySelectorAll('a').forEach((link) => {
			link.addEventListener('click', () => {
				if (siteHeader.classList.contains('menu-open')) {
					setMenuOpen(false);
				}
			});
		});
	}

	const prefersLightQuery = window.matchMedia?.('(prefers-color-scheme: light)');

	function getSystemPrefersLight() {
		return Boolean(prefersLightQuery?.matches);
	}

	function isLightThemeActive() {
		if (root.classList.contains('light-mode')) return true;
		if (root.classList.contains('dark-mode')) return false;
		return getSystemPrefersLight();
	}

	function syncThemeButton(isLight) {
		if (!themeToggle) return;
		themeToggle.setAttribute('aria-pressed', String(isLight));
		themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
	}

	function applyThemeOverride(theme) {
		root.classList.toggle('light-mode', theme === 'light');
		root.classList.toggle('dark-mode', theme === 'dark');
		syncThemeButton(theme ? theme === 'light' : getSystemPrefersLight());
	}

	syncThemeButton(isLightThemeActive());

	themeToggle?.addEventListener('click', (event) => {
		event.preventDefault();
		const nextIsLight = !isLightThemeActive();
		const override = nextIsLight === getSystemPrefersLight()
			? null
			: (nextIsLight ? 'light' : 'dark');
		writeStorage('theme', override);
		applyThemeOverride(override);
	});

	prefersLightQuery?.addEventListener('change', (event) => {
		if (root.classList.contains('light-mode') || root.classList.contains('dark-mode')) return;
		syncThemeButton(event.matches);
	});

	document.querySelectorAll('.bandcamp-load-btn').forEach((button) => {
		button.addEventListener('click', () => {
			const src = button.dataset.embedSrc;
			const title = button.dataset.embedTitle || 'Bandcamp audio player';
			const wrap = button.closest('.bandcamp-wrap');
			if (!src || !wrap) return;

			const iframe = Object.assign(document.createElement('iframe'), {
				className: 'bandcamp-player',
				title,
				src,
				allow: 'autoplay'
			});

			const fallbackHref = button.dataset.fallbackUrl || wrap.querySelector('.bandcamp-fallback-link')?.getAttribute('href');
			if (fallbackHref) {
				iframe.appendChild(Object.assign(document.createElement('a'), {
					href: fallbackHref,
					textContent: title
				}));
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
	const readerSettingButtons = readerSettingsMenu
		? readerSettingsMenu.querySelectorAll('[data-reader-setting]')
		: [];

	function normalizeReaderSettings(raw) {
		const settings = { ...READER_DEFAULTS };
		if (!raw) return settings;
		for (const key of Object.keys(READER_DEFAULTS)) {
			if (READER_VALID[key].includes(raw[key])) {
				settings[key] = raw[key];
			}
		}
		return settings;
	}

	function applyReaderSettings(settings) {
		for (const [key, def] of Object.entries(READER_DEFAULTS)) {
			const attr = `data-reader-${key}`;
			if (settings[key] === def) {
				root.removeAttribute(attr);
			} else {
				root.setAttribute(attr, settings[key]);
			}
		}

		readerSettingButtons.forEach((btn) => {
			const { readerSetting, readerValue } = btn.dataset;
			btn.setAttribute('aria-pressed', String(settings[readerSetting] === readerValue));
		});
	}

	let currentReaderSettings = normalizeReaderSettings(readJson(READER_SETTINGS_KEY));
	applyReaderSettings(currentReaderSettings);

	let scheduleReadingProgressUpdate;

	if (readerSettingsToggle && readerSettingsMenu) {
		readerSettingsToggle.addEventListener('click', (event) => {
			event.stopPropagation();
			const nextOpen = readerSettingsMenu.hidden;
			if (nextOpen && siteHeader?.classList.contains('menu-open')) {
				setMenuOpen(false);
			}
			setReaderMenuOpen(nextOpen);
		});

		readerSettingsMenu.querySelector('#readerSettingsReset')?.addEventListener('click', () => {
			currentReaderSettings = { ...READER_DEFAULTS };
			applyReaderSettings(currentReaderSettings);
			writeStorage(READER_SETTINGS_KEY, null);
			scheduleReadingProgressUpdate?.();
		});

		readerSettingButtons.forEach((btn) => {
			btn.addEventListener('click', () => {
				const { readerSetting: key, readerValue: val } = btn.dataset;
				if (!READER_VALID[key]?.includes(val)) return;
				currentReaderSettings[key] = val;
				applyReaderSettings(currentReaderSettings);
				writeStorage(READER_SETTINGS_KEY, JSON.stringify(currentReaderSettings));
				scheduleReadingProgressUpdate?.();
			});
		});

		document.addEventListener('click', (event) => {
			if (readerSettingsMenu.hidden) return;
			if (readerSettingsMenu.contains(event.target) || readerSettingsToggle.contains(event.target)) return;
			setReaderMenuOpen(false);
		});
	}

	function normalizePath(href) {
		if (!href || typeof href !== 'string') return '';
		try {
			return new URL(href, window.location.origin).pathname.replace(/\/+$/, '') || '/';
		} catch {
			return '';
		}
	}

	const vestigeArticle = document.querySelector('article[data-vestige-url]');
	if (vestigeArticle) {
		const {
			vestigeUrl: url,
			vestigeChapter: chapterAttr = '',
			vestigeTitle: titleAttr = '',
			readingMinutes
		} = vestigeArticle.dataset;
		const totalMinutes = parseInt(readingMinutes, 10) || 0;
		const progressBar = document.querySelector('#readingProgress .reading-progress-bar');
		const readingTimeEl = vestigeArticle.querySelector('.reading-time');
		const footerStatusEl = document.getElementById('footerReadingStatus');

		const VALID_MOODS = new Set(['fog', 'night', 'memory', 'dread', 'default']);
		function normalizeMood(raw) {
			const value = (raw || '').trim().toLowerCase();
			return VALID_MOODS.has(value) ? value : 'default';
		}

		const baseMood = normalizeMood(vestigeArticle.dataset.baseMood);
		const moodMarkers = Array.from(vestigeArticle.querySelectorAll('[data-mood]')).filter((el) =>
			VALID_MOODS.has((el.dataset.mood || '').trim().toLowerCase())
		);
		let currentMood = normalizeMood(root.getAttribute('data-mood'));

		function applyMood(mood) {
			const next = normalizeMood(mood);
			if (next === currentMood) return;
			currentMood = next;
			if (next === 'default') {
				root.removeAttribute('data-mood');
			} else {
				root.setAttribute('data-mood', next);
			}
		}

		function syncActiveMood() {
			if (moodMarkers.length === 0) return;
			const triggerY = window.innerHeight * 0.4;
			let nextMood = baseMood;
			for (const marker of moodMarkers) {
				if (marker.getBoundingClientRect().top <= triggerY) {
					nextMood = normalizeMood(marker.dataset.mood);
				} else {
					break;
				}
			}
			applyMood(nextMood);
		}

		const hasMoodObserver = moodMarkers.length > 0 && 'IntersectionObserver' in window;
		if (hasMoodObserver) {
			const moodObserver = new IntersectionObserver(() => {
				syncActiveMood();
			}, {
				rootMargin: '100000px 0px -60% 0px',
				threshold: 0
			});
			moodMarkers.forEach((marker) => moodObserver.observe(marker));
			syncActiveMood();
			window.addEventListener('resize', syncActiveMood, { passive: true });
		}

		const getMaxScroll = () => root.scrollHeight - window.innerHeight;
		function getScrollProgress() {
			const ratio = window.scrollY / Math.max(1, getMaxScroll());
			if (!isFinite(ratio) || ratio < 0) return 0;
			return ratio > 1 ? 1 : ratio;
		}

		let progressRaf = 0;
		let lastProgressStr = '';
		let lastReadingText = null;
		let lastFooterText = null;

		function updateReadingProgress() {
			progressRaf = 0;
			const progress = getScrollProgress();
			const progressStr = progress.toFixed(4);
			if (progressBar && progressStr !== lastProgressStr) {
				lastProgressStr = progressStr;
				progressBar.style.transform = `scaleX(${progressStr})`;
			}
			if (totalMinutes > 0) {
				let readingText;
				let footerText;
				if (progress <= 0.01) {
					readingText = `${totalMinutes} min read`;
					footerText = '';
				} else if (progress >= 0.99) {
					readingText = 'Finished';
					footerText = 'End of chapter';
				} else {
					const remaining = Math.max(1, Math.ceil(totalMinutes * (1 - progress)));
					readingText = footerText = `~${remaining} min left`;
				}
				if (readingTimeEl && readingText !== lastReadingText) {
					lastReadingText = readingText;
					readingTimeEl.textContent = readingText;
				}
				if (footerStatusEl && footerText !== lastFooterText) {
					lastFooterText = footerText;
					footerStatusEl.textContent = footerText;
				}
			}
			if (moodMarkers.length > 0 && !hasMoodObserver) {
				syncActiveMood();
			}
		}

		scheduleReadingProgressUpdate = () => {
			if (!progressRaf) {
				progressRaf = window.requestAnimationFrame(updateReadingProgress);
			}
		};

		if (url) {
			const saved = readJson(VESTIGE_STORAGE_KEY);
			const currentPath = normalizePath(url);
			const isSameChapter = Boolean(currentPath && normalizePath(saved?.url) === currentPath);
			const shouldResume = window.location.hash === '#resume' &&
				isSameChapter &&
				typeof saved.scroll === 'number' &&
				saved.scroll > 0.01 &&
				saved.scroll < 0.995;

			let pendingRestoreScroll = shouldResume ? saved.scroll : null;

			function jumpToScrollFraction(fraction) {
				const targetY = Math.round(Math.max(0, getMaxScroll()) * fraction);
				window.scrollTo({ top: targetY, behavior: 'instant' });
			}

			if (shouldResume) {
				jumpToScrollFraction(saved.scroll);
				syncActiveMood();
				history.replaceState?.(null, '', location.pathname + location.search);
				document.fonts?.ready?.then(() => {
					if (pendingRestoreScroll !== null) {
						jumpToScrollFraction(pendingRestoreScroll);
						syncActiveMood();
						scheduleReadingProgressUpdate();
					}
				});
			}

			function persistProgress(scrollFraction) {
				const value = typeof scrollFraction === 'number' ? scrollFraction : getScrollProgress();
				writeStorage(VESTIGE_STORAGE_KEY, JSON.stringify({
					url,
					chapter: chapterAttr,
					title: titleAttr,
					scroll: Number(value.toFixed(4)),
					updatedAt: Date.now()
				}));
			}

			persistProgress(shouldResume ? saved.scroll : getScrollProgress());

			let lastSaveTime = Date.now();
			let saveTimer = null;

			function flushProgress() {
				if (saveTimer) {
					clearTimeout(saveTimer);
					saveTimer = null;
				}
				persistProgress();
			}

			function handleScrollSave() {
				pendingRestoreScroll = null;
				const now = Date.now();
				if (now - lastSaveTime >= 500) {
					lastSaveTime = now;
					persistProgress();
				} else if (!saveTimer) {
					saveTimer = setTimeout(() => {
						saveTimer = null;
						lastSaveTime = Date.now();
						persistProgress();
					}, 500 - (now - lastSaveTime));
				}
			}

			window.addEventListener('scroll', () => {
				scheduleReadingProgressUpdate();
				handleScrollSave();
			}, { passive: true });

			window.addEventListener('resize', scheduleReadingProgressUpdate, { passive: true });

			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'hidden') {
					flushProgress();
				}
			});

			window.addEventListener('pagehide', flushProgress);
		}

		updateReadingProgress();
	}

	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			if (siteHeader && menuToggle && siteHeader.classList.contains('menu-open')) {
				setMenuOpen(false);
				menuToggle.focus();
			} else if (readerSettingsToggle && readerSettingsMenu && !readerSettingsMenu.hidden) {
				setReaderMenuOpen(false);
				readerSettingsToggle.focus();
			}
			return;
		}

		if (event.defaultPrevented) return;
		if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		if (siteHeader?.classList.contains('menu-open')) return;
		if (readerSettingsMenu && !readerSettingsMenu.hidden) return;

		const target = event.target;
		if (target?.nodeType === 1 && (
			target.isContentEditable ||
			target.closest('input, textarea, select, [contenteditable], [role="textbox"], [role="slider"]')
		)) {
			return;
		}

		const rel = event.key === 'ArrowLeft' ? 'prev' : 'next';
		const navTarget = document.querySelector(`a[rel="${rel}"]`) || document.querySelector(`link[rel="${rel}"]`);
		if (navTarget?.href) {
			window.location.href = navTarget.href;
		}
	});

	const continueBanner = document.getElementById('continueReading');
	const continueChapter = document.getElementById('continueReadingChapter');
	const continueLink = document.getElementById('continueReadingLink');
	const clearContinueBtn = document.getElementById('clearContinueReading');
	const tocNav = document.getElementById('tableOfContents');

	if (continueBanner && continueChapter && continueLink && tocNav) {
		const tocRows = tocNav.querySelectorAll('tbody tr');
		let lastMarkedRow = null;
		let lastBadge = null;

		function renderContinueReading() {
			if (lastMarkedRow) {
				lastMarkedRow.classList.remove('is-last-read');
				lastMarkedRow = null;
			}
			if (lastBadge) {
				lastBadge.remove();
				lastBadge = null;
			}

			const saved = readJson(VESTIGE_STORAGE_KEY);
			const savedPath = normalizePath(saved?.url);
			if (!savedPath) {
				continueBanner.hidden = true;
				return;
			}

			let matchedRow = null;
			let matchedLink = null;
			for (const row of tocRows) {
				const link = row.querySelector('a[href]');
				if (link && normalizePath(link.getAttribute('href')) === savedPath) {
					matchedRow = row;
					matchedLink = link;
					break;
				}
			}

			if (!matchedRow || !matchedLink) {
				continueBanner.hidden = true;
				return;
			}

			const chapterNum = (matchedRow.dataset.vestigeChapter || '').trim();
			const chapterTitle = (matchedRow.dataset.vestigeTitle || matchedLink.textContent || '').trim();
			const scrollFraction = typeof saved.scroll === 'number' && isFinite(saved.scroll) ? saved.scroll : 0;
			const label = chapterNum ? `Ch. ${chapterNum}: ${chapterTitle}` : chapterTitle;
			continueChapter.textContent = scrollFraction >= 0.02
				? `${label} \u00b7 ${Math.round(scrollFraction * 100)}%`
				: label;
			continueLink.setAttribute(
				'href',
				matchedLink.getAttribute('href') + (scrollFraction > 0.01 ? '#resume' : '')
			);

			matchedRow.classList.add('is-last-read');
			const badge = Object.assign(document.createElement('span'), {
				className: 'toc-last-read-badge',
				textContent: 'Last read'
			});
			matchedLink.appendChild(badge);
			lastMarkedRow = matchedRow;
			lastBadge = badge;

			continueBanner.hidden = false;
		}

		clearContinueBtn?.addEventListener('click', () => {
			writeStorage(VESTIGE_STORAGE_KEY, null);
			renderContinueReading();
		});

		renderContinueReading();
		window.addEventListener('pageshow', (event) => {
			if (event.persisted) {
				renderContinueReading();
			}
		});
	}
});
