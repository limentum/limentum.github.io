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

	function syncThemeButton(isLight) {
		if (!themeToggle) return;
		themeToggle.setAttribute('aria-pressed', isLight ? 'true' : 'false');
		themeToggle.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
	}

	const savedTheme = localStorage.getItem('theme');
	if (savedTheme === 'light') {
		root.classList.add('light-mode');
	}
	syncThemeButton(root.classList.contains('light-mode'));

	if (themeToggle) {
		themeToggle.addEventListener('click', function(event) {
			event.preventDefault();
			const isLight = root.classList.toggle('light-mode');
			localStorage.setItem('theme', isLight ? 'light' : 'dark');
			syncThemeButton(isLight);
		});
	}
});
