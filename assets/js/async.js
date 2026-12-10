(function() {
	let deferredPrompt = null;

	window.addEventListener('beforeinstallprompt', (event) => {
		event.preventDefault();
		deferredPrompt = event;
	});

	let promptScheduled = false;

	window.addEventListener('scroll', () => {
		if (!promptScheduled) {
			promptScheduled = true;
			setTimeout(showInstallPrompt, 15000);
		}
	}, { once: true, passive: true });

	async function showInstallPrompt() {
		if (!deferredPrompt) return;
		deferredPrompt.prompt();
		try {
			const choiceResult = await deferredPrompt.userChoice;
			if (choiceResult.outcome === 'accepted') {
				console.log('User accepted the install prompt');
			} else {
				console.log('User dismissed the install prompt');
			}
			deferredPrompt = null;
		} catch (err) {
			console.log('Error with install prompt: ', err);
		}
	}
})();
