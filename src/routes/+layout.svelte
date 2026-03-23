<script>
	import '../app.css';
	import Icon from '$lib/components/Icon.svelte';
	import { onMount } from 'svelte';
	let { children } = $props();

	let isDark = $state(false);

	onMount(() => {
		const saved = localStorage.getItem('theme');
		if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
			isDark = true;
			document.documentElement.setAttribute('data-theme', 'dark');
		}
	});

	function toggleTheme() {
		isDark = !isDark;
		document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
		localStorage.setItem('theme', isDark ? 'dark' : 'light');
	}
</script>

<svelte:head>
	<title>PromptClinic — Klinik Prompt-mu</title>
</svelte:head>

<div class="layout">
	<a href="#main-content" class="skip-link">Skip to main content</a>
	<header class="layout-header">
		<a href="/" class="logo">
			<span class="logo-icon"><Icon name="stethoscope" size={20} /></span>
			<span class="logo-text">PromptClinic</span>
		</a>
		<button class="theme-toggle" onclick={toggleTheme} aria-label="Toggle dark mode">
			{#if isDark}
				<Icon name="sun" size={18} />
			{:else}
				<Icon name="moon" size={18} />
			{/if}
		</button>
	</header>

	<main id="main-content" class="layout-main">
		{@render children()}
	</main>

	<footer class="layout-footer">
		<p>Dibuat dengan <Icon name="coffee" size={14} /> dan rasa penasaran. Bukan produk komersial.</p>
	</footer>
</div>

<style>
	.layout {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
	}

	.layout-header {
		padding: var(--space-4) var(--space-6);
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-bottom: 1px solid var(--color-border);
		background-color: var(--color-surface);
	}

	.logo {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		text-decoration: none;
		color: var(--color-text);
	}

	.logo-icon {
		font-size: var(--text-xl);
	}

	.logo-text {
		font-family: var(--font-heading);
		font-size: var(--text-lg);
		font-weight: 700;
		letter-spacing: -0.01em;
	}

	.layout-main {
		flex: 1;
		width: 100%;
		max-width: var(--max-w-content);
		margin: 0 auto;
		padding: var(--space-8) var(--space-6);
	}

	.layout-footer {
		padding: var(--space-6);
		text-align: center;
		font-size: var(--text-sm);
		color: var(--color-text-muted);
		border-top: 1px solid var(--color-border);
	}

	@media (max-width: 640px) {
		.layout-main {
			padding: var(--space-6) var(--space-4);
		}
	}
</style>
