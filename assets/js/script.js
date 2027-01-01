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

	const soundtrackEl = document.querySelector('aside.chapter-soundtrack');
	if (soundtrackEl) {
		const SOUNDTRACK_VOLUME_KEY = 'vestige:soundtrackVolume';
		const SVG_NS = 'http://www.w3.org/2000/svg';
		const soundtrackType = soundtrackEl.dataset.soundtrackType;
		const soundtrackTitle = soundtrackEl.dataset.soundtrackTitle || 'Chapter soundtrack';
		const soundtrackArtist = soundtrackEl.dataset.soundtrackArtist || '';
		const fallbackUrl = soundtrackEl.dataset.fallbackUrl || '';
		const fullLabel = soundtrackArtist ? `${soundtrackTitle} \u00b7 ${soundtrackArtist}` : soundtrackTitle;
		const idleEl = soundtrackEl.querySelector('.soundtrack-idle');
		const optInBtn = soundtrackEl.querySelector('.soundtrack-optin-btn');
		const activeEl = soundtrackEl.querySelector('.soundtrack-active');
		const sentinelEl = soundtrackEl.previousElementSibling?.classList.contains('soundtrack-sentinel')
			? soundtrackEl.previousElementSibling
			: null;

		function createSvg(paths, size = 16, fill = 'none') {
			const svg = document.createElementNS(SVG_NS, 'svg');
			svg.setAttribute('width', String(size));
			svg.setAttribute('height', String(size));
			svg.setAttribute('viewBox', '0 0 24 24');
			svg.setAttribute('fill', fill);
			svg.setAttribute('stroke', fill === 'none' ? 'currentColor' : 'none');
			svg.setAttribute('stroke-width', '2');
			svg.setAttribute('stroke-linecap', 'round');
			svg.setAttribute('stroke-linejoin', 'round');
			svg.setAttribute('aria-hidden', 'true');
			for (const def of paths) {
				const el = document.createElementNS(SVG_NS, def.tag);
				for (const [k, v] of Object.entries(def.attrs)) {
					el.setAttribute(k, v);
				}
				svg.appendChild(el);
			}
			return svg;
		}

		const ICONS = {
			play: () => createSvg([{ tag: 'polygon', attrs: { points: '6 3 20 12 6 21 6 3' } }], 15, 'currentColor'),
			pause: () => createSvg([
				{ tag: 'rect', attrs: { x: '6', y: '4', width: '4', height: '16', rx: '1' } },
				{ tag: 'rect', attrs: { x: '14', y: '4', width: '4', height: '16', rx: '1' } }
			], 15, 'currentColor'),
			loop: () => createSvg([
				{ tag: 'path', attrs: { d: 'm17 2 4 4-4 4' } },
				{ tag: 'path', attrs: { d: 'M3 11v-1a4 4 0 0 1 4-4h14' } },
				{ tag: 'path', attrs: { d: 'm7 22-4-4 4-4' } },
				{ tag: 'path', attrs: { d: 'M21 13v1a4 4 0 0 1-4 4H3' } }
			], 15),
			volumeOn: () => createSvg([
				{ tag: 'polygon', attrs: { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' } },
				{ tag: 'path', attrs: { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' } }
			], 15),
			volumeMute: () => createSvg([
				{ tag: 'polygon', attrs: { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' } },
				{ tag: 'line', attrs: { x1: '22', y1: '9', x2: '16', y2: '15' } },
				{ tag: 'line', attrs: { x1: '16', y1: '9', x2: '22', y2: '15' } }
			], 15),
			minimize: () => createSvg([{ tag: 'path', attrs: { d: 'M5 12h14' } }], 15),
			expand: () => createSvg([{ tag: 'path', attrs: { d: 'm15 3 6 6M9 21l-6-6M21 3l-7 7M3 21l7-7' } }], 14),
			close: () => createSvg([
				{ tag: 'path', attrs: { d: 'M18 6 6 18' } },
				{ tag: 'path', attrs: { d: 'm6 6 12 12' } }
			], 15),
			note: () => createSvg([
				{ tag: 'path', attrs: { d: 'M9 18V5l12-2v13' } },
				{ tag: 'circle', attrs: { cx: '6', cy: '18', r: '3' } },
				{ tag: 'circle', attrs: { cx: '18', cy: '16', r: '3' } }
			], 14),
			external: () => createSvg([
				{ tag: 'path', attrs: { d: 'M15 3h6v6' } },
				{ tag: 'path', attrs: { d: 'M10 14 21 3' } },
				{ tag: 'path', attrs: { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' } }
			], 14)
		};

		function formatTime(seconds) {
			if (!isFinite(seconds) || seconds < 0) return '0:00';
			const total = Math.floor(seconds);
			const mins = Math.floor(total / 60);
			const secs = total % 60;
			return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
		}

		function updateRangeProgress(input, ratio) {
			const clamped = isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
			input.style.setProperty('--range-progress', `${(clamped * 100).toFixed(2)}%`);
		}

		function clampVolume(raw) {
			const parsed = parseFloat(raw);
			if (!isFinite(parsed)) return 0.7;
			return Math.max(0, Math.min(1, parsed));
		}

		function buildThemedBandcampSrc(src, themed) {
			if (!themed) return src;
			const isLight = isLightThemeActive();
			const bg = isLight ? 'ffffff' : '333333';
			const link = isLight ? 'cc5239' : 'e46e55';
			let next = src.replace(/\/bgcol=[0-9a-fA-F]{6}\//, `/bgcol=${bg}/`);
			next = next.replace(/\/linkcol=[0-9a-fA-F]{6}\//, `/linkcol=${link}/`);
			return next;
		}

		function syncStuckState() {
			if (!sentinelEl || !soundtrackEl.classList.contains('is-active')) {
				soundtrackEl.classList.remove('is-stuck');
				return;
			}
			const rect = sentinelEl.getBoundingClientRect();
			soundtrackEl.classList.toggle('is-stuck', rect.top < 12);
		}

		if (sentinelEl && 'IntersectionObserver' in window) {
			const stickyObserver = new IntersectionObserver((entries) => {
				if (!soundtrackEl.classList.contains('is-active')) {
					soundtrackEl.classList.remove('is-stuck');
					return;
				}
				const entry = entries[0];
				const stuck = !entry.isIntersecting && entry.boundingClientRect.top < 0;
				soundtrackEl.classList.toggle('is-stuck', stuck);
			}, {
				threshold: 0,
				rootMargin: '-12px 0px 0px 0px'
			});
			stickyObserver.observe(sentinelEl);
		}

		function makeIconButton(className, label, iconFactory) {
			const btn = Object.assign(document.createElement('button'), {
				type: 'button',
				className
			});
			btn.setAttribute('aria-label', label);
			btn.title = label;
			btn.appendChild(iconFactory());
			return btn;
		}

		function makeMinimizeButton(onToggle) {
			const btn = makeIconButton('soundtrack-icon-btn soundtrack-min-btn', 'Minimize player', ICONS.minimize);
			btn.setAttribute('aria-expanded', 'true');
			btn.addEventListener('click', () => {
				const minimized = soundtrackEl.classList.toggle('is-minimized');
				btn.setAttribute('aria-expanded', String(!minimized));
				const label = minimized ? 'Expand player' : 'Minimize player';
				btn.setAttribute('aria-label', label);
				btn.title = label;
				btn.replaceChildren(minimized ? ICONS.expand() : ICONS.minimize());
				onToggle?.(minimized);
				scheduleReadingProgressUpdate?.();
			});
			return btn;
		}

		function deactivatePlayer() {
			soundtrackEl.classList.remove('is-active', 'is-stuck', 'is-minimized');
			if (activeEl) activeEl.hidden = true;
			if (idleEl) idleEl.hidden = false;
			if (optInBtn) {
				optInBtn.setAttribute('aria-expanded', 'false');
				optInBtn.focus();
			}
			scheduleReadingProgressUpdate?.();
		}

		function activatePlayer() {
			soundtrackEl.classList.add('is-active');
			soundtrackEl.classList.remove('is-minimized');
			if (idleEl) idleEl.hidden = true;
			if (activeEl) activeEl.hidden = false;
			if (optInBtn) optInBtn.setAttribute('aria-expanded', 'true');
			syncStuckState();
			scheduleReadingProgressUpdate?.();
		}

		let audioInstance = null;
		let audioControlsBuilt = false;

		function initAudioPlayer() {
			const audioSrc = soundtrackEl.dataset.audioSrc;
			if (!audioSrc || !activeEl) return;

			if (!audioControlsBuilt) {
				audioControlsBuilt = true;
				const initialLoop = soundtrackEl.dataset.loop !== 'false';
				const initialVolume = clampVolume(readStorage(SOUNDTRACK_VOLUME_KEY));

				const audio = Object.assign(document.createElement('audio'), {
					preload: 'metadata',
					src: audioSrc,
					loop: initialLoop,
					volume: initialVolume
				});
				audioInstance = audio;

				const bar = Object.assign(document.createElement('div'), {
					className: 'soundtrack-audio-bar'
				});

				const playBtn = makeIconButton('soundtrack-play-btn', 'Play soundtrack', ICONS.play);
				const mainCol = Object.assign(document.createElement('div'), {
					className: 'soundtrack-audio-main'
				});
				const topRow = Object.assign(document.createElement('div'), {
					className: 'soundtrack-audio-top'
				});
				const titleSpan = Object.assign(document.createElement('span'), {
					className: 'soundtrack-active-title',
					textContent: fullLabel
				});
				const timeSpan = Object.assign(document.createElement('span'), {
					className: 'soundtrack-time',
					textContent: '0:00'
				});
				topRow.append(titleSpan, timeSpan);

				const seekInput = Object.assign(document.createElement('input'), {
					type: 'range',
					className: 'soundtrack-seek',
					min: '0',
					max: '100',
					step: '0.1',
					value: '0'
				});
				seekInput.setAttribute('aria-label', 'Seek soundtrack');
				updateRangeProgress(seekInput, 0);
				mainCol.append(topRow, seekInput);

				const controls = Object.assign(document.createElement('div'), {
					className: 'soundtrack-controls'
				});

				const loopBtn = makeIconButton('soundtrack-icon-btn soundtrack-loop-btn', 'Loop soundtrack', ICONS.loop);
				loopBtn.setAttribute('aria-pressed', String(initialLoop));

				const volumeGroup = Object.assign(document.createElement('div'), {
					className: 'soundtrack-volume-group'
				});
				const muteBtn = makeIconButton('soundtrack-icon-btn soundtrack-mute-btn', 'Mute soundtrack', ICONS.volumeOn);
				muteBtn.setAttribute('aria-pressed', 'false');
				const volumeInput = Object.assign(document.createElement('input'), {
					type: 'range',
					className: 'soundtrack-volume',
					min: '0',
					max: '1',
					step: '0.02',
					value: String(initialVolume)
				});
				volumeInput.setAttribute('aria-label', 'Soundtrack volume');
				updateRangeProgress(volumeInput, initialVolume);
				volumeGroup.append(muteBtn, volumeInput);

				const minBtn = makeMinimizeButton();
				const closeBtn = makeIconButton('soundtrack-icon-btn soundtrack-close-btn', 'Stop and close soundtrack player', ICONS.close);

				controls.append(loopBtn, volumeGroup, minBtn, closeBtn);
				bar.append(playBtn, mainCol, controls);

				const statusMsg = Object.assign(document.createElement('p'), {
					className: 'soundtrack-status-msg',
					hidden: true
				});
				statusMsg.setAttribute('role', 'status');

				activeEl.replaceChildren(bar, statusMsg, audio);

				let isSeeking = false;
				let lastNonZeroVolume = initialVolume > 0 ? initialVolume : 0.7;

				function syncPlayButton() {
					const playing = !audio.paused && !audio.ended;
					playBtn.replaceChildren(playing ? ICONS.pause() : ICONS.play());
					const label = playing ? 'Pause soundtrack' : 'Play soundtrack';
					playBtn.setAttribute('aria-label', label);
					playBtn.title = label;
				}

				function syncTime() {
					const dur = audio.duration;
					const cur = audio.currentTime || 0;
					if (isFinite(dur) && dur > 0) {
						timeSpan.textContent = `${formatTime(cur)} / ${formatTime(dur)}`;
						if (!isSeeking) {
							const ratio = cur / dur;
							seekInput.value = String((ratio * 100).toFixed(2));
							updateRangeProgress(seekInput, ratio);
						}
					} else {
						timeSpan.textContent = formatTime(cur);
					}
				}

				function syncVolumeUI() {
					const muted = audio.muted || audio.volume === 0;
					muteBtn.setAttribute('aria-pressed', String(muted));
					const label = muted ? 'Unmute soundtrack' : 'Mute soundtrack';
					muteBtn.setAttribute('aria-label', label);
					muteBtn.title = label;
					muteBtn.replaceChildren(muted ? ICONS.volumeMute() : ICONS.volumeOn());
					const shownVol = audio.muted ? 0 : audio.volume;
					volumeInput.value = String(shownVol);
					updateRangeProgress(volumeInput, shownVol);
				}

				playBtn.addEventListener('click', () => {
					statusMsg.hidden = true;
					if (audio.paused || audio.ended) {
						audio.play().catch(() => {
							statusMsg.textContent = 'Could not start audio playback. Press play to try again.';
							statusMsg.hidden = false;
						});
					} else {
						audio.pause();
					}
				});

				const startSeek = () => { isSeeking = true; };
				const endSeek = () => {
					if (!isSeeking) return;
					isSeeking = false;
					if (isFinite(audio.duration) && audio.duration > 0) {
						audio.currentTime = (parseFloat(seekInput.value) / 100) * audio.duration;
					}
				};
				seekInput.addEventListener('pointerdown', startSeek);
				seekInput.addEventListener('mousedown', startSeek);
				seekInput.addEventListener('touchstart', startSeek, { passive: true });
				seekInput.addEventListener('input', () => {
					const ratio = parseFloat(seekInput.value) / 100;
					updateRangeProgress(seekInput, ratio);
					if (isFinite(audio.duration) && audio.duration > 0) {
						timeSpan.textContent = `${formatTime(ratio * audio.duration)} / ${formatTime(audio.duration)}`;
					}
				});
				seekInput.addEventListener('change', () => {
					isSeeking = false;
					if (isFinite(audio.duration) && audio.duration > 0) {
						audio.currentTime = (parseFloat(seekInput.value) / 100) * audio.duration;
					}
				});
				seekInput.addEventListener('pointerup', endSeek);

				loopBtn.addEventListener('click', () => {
					audio.loop = !audio.loop;
					loopBtn.setAttribute('aria-pressed', String(audio.loop));
				});

				muteBtn.addEventListener('click', () => {
					if (audio.muted || audio.volume === 0) {
						audio.muted = false;
						if (audio.volume === 0) {
							audio.volume = lastNonZeroVolume;
							writeStorage(SOUNDTRACK_VOLUME_KEY, String(audio.volume));
						}
					} else {
						lastNonZeroVolume = audio.volume;
						audio.muted = true;
					}
					syncVolumeUI();
				});

				volumeInput.addEventListener('input', () => {
					const nextVol = clampVolume(volumeInput.value);
					audio.volume = nextVol;
					audio.muted = nextVol === 0;
					if (nextVol > 0) lastNonZeroVolume = nextVol;
					writeStorage(SOUNDTRACK_VOLUME_KEY, String(nextVol));
					syncVolumeUI();
				});

				closeBtn.addEventListener('click', () => {
					audio.pause();
					statusMsg.hidden = true;
					deactivatePlayer();
				});

				audio.addEventListener('play', syncPlayButton);
				audio.addEventListener('pause', syncPlayButton);
				audio.addEventListener('ended', syncPlayButton);
				audio.addEventListener('timeupdate', syncTime);
				audio.addEventListener('loadedmetadata', syncTime);
				audio.addEventListener('durationchange', syncTime);
				audio.addEventListener('error', () => {
					statusMsg.textContent = 'Unable to load the chapter soundtrack.';
					statusMsg.hidden = false;
					syncPlayButton();
				});

				syncVolumeUI();
				syncPlayButton();
			}

			activatePlayer();
			audioInstance?.play().catch(() => {
				const statusMsg = activeEl.querySelector('.soundtrack-status-msg');
				if (statusMsg) {
					statusMsg.textContent = 'Tap play to start the soundtrack.';
					statusMsg.hidden = false;
				}
			});
		}

		function initBandcampPlayer() {
			const rawSrc = soundtrackEl.dataset.bandcampSrc;
			if (!rawSrc || !activeEl) return;
			const isThemed = soundtrackEl.dataset.bandcampThemed === 'true';
			const embedSrc = buildThemedBandcampSrc(rawSrc, isThemed);

			const wrap = Object.assign(document.createElement('div'), {
				className: 'soundtrack-bandcamp-bar'
			});
			const header = Object.assign(document.createElement('div'), {
				className: 'soundtrack-bandcamp-header'
			});
			const info = Object.assign(document.createElement('div'), {
				className: 'soundtrack-bandcamp-info'
			});
			info.appendChild(ICONS.note());
			info.appendChild(Object.assign(document.createElement('span'), {
				className: 'soundtrack-active-title',
				textContent: fullLabel
			}));

			const controls = Object.assign(document.createElement('div'), {
				className: 'soundtrack-controls'
			});
			if (fallbackUrl) {
				const ext = Object.assign(document.createElement('a'), {
					className: 'soundtrack-icon-btn',
					href: fallbackUrl,
					target: '_blank',
					rel: 'noopener noreferrer'
				});
				ext.setAttribute('aria-label', `Open ${soundtrackTitle} on Bandcamp`);
				ext.title = 'Open on Bandcamp';
				ext.appendChild(ICONS.external());
				controls.appendChild(ext);
			}

			const minBtn = makeMinimizeButton();
			const closeBtn = makeIconButton('soundtrack-icon-btn soundtrack-close-btn', 'Stop and close soundtrack player', ICONS.close);
			closeBtn.addEventListener('click', () => {
				activeEl.replaceChildren();
				deactivatePlayer();
			});

			controls.append(minBtn, closeBtn);
			header.append(info, controls);

			const iframe = Object.assign(document.createElement('iframe'), {
				className: rawSrc.includes('size=large')
					? 'soundtrack-bandcamp-frame is-large'
					: 'soundtrack-bandcamp-frame',
				title: `Bandcamp soundtrack player for ${fullLabel}`,
				src: embedSrc,
				allow: 'autoplay'
			});

			if (fallbackUrl) {
				iframe.appendChild(Object.assign(document.createElement('a'), {
					href: fallbackUrl,
					textContent: fullLabel
				}));
			}

			wrap.append(header, iframe);
			activeEl.replaceChildren(wrap);
			activatePlayer();
		}

		optInBtn?.addEventListener('click', () => {
			if (soundtrackType === 'audio') {
				initAudioPlayer();
			} else if (soundtrackType === 'bandcamp') {
				initBandcampPlayer();
			}
		});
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
			target.closest('input, textarea, select, audio, [contenteditable], [role="textbox"], [role="slider"]')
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
