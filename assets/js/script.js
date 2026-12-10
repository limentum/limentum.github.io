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
	const menuToggle = document.getElementById('menu-toggle');
	const hamburgerMenu = document.querySelector('.hamburger-menu');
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

	function syncMenuState() {
		if (!menuToggle || !hamburgerMenu) return;
		const isMobile = window.innerWidth <= 820;
		hamburgerMenu.setAttribute('aria-hidden', isMobile ? 'false' : 'true');
		if (!isMobile && menuToggle.checked) {
			menuToggle.checked = false;
		}
		hamburgerMenu.setAttribute('aria-expanded', menuToggle.checked ? 'true' : 'false');
	}

	if (menuToggle && hamburgerMenu) {
		syncMenuState();
		window.addEventListener('resize', syncMenuState);

		menuToggle.addEventListener('change', function() {
			hamburgerMenu.setAttribute('aria-expanded', this.checked ? 'true' : 'false');
		});

		hamburgerMenu.addEventListener('keydown', function(e) {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				menuToggle.checked = !menuToggle.checked;
				menuToggle.dispatchEvent(new Event('change'));
			}
		});

		document.addEventListener('keydown', function(e) {
			if (e.key === 'Escape' && menuToggle.checked) {
				menuToggle.checked = false;
				menuToggle.dispatchEvent(new Event('change'));
			}
		});

		if (headerNav) {
			headerNav.querySelectorAll('a').forEach(function(link) {
				link.addEventListener('click', function() {
					if (menuToggle.checked) {
						menuToggle.checked = false;
						menuToggle.dispatchEvent(new Event('change'));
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
