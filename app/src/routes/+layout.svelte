<script lang="ts">
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link
		href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;500;600;700&family=DM+Serif+Display&display=swap"
		rel="stylesheet"
	/>
	<title>RPG Stone — โหวต Game of the Year 2026</title>
</svelte:head>

{@render children()}

<style>
	:global {
		:root {
			--bg: #07090b;
			--panel: #14181c;
			--panel-2: #1c2126;
			--line: #2a3036;
			--text: #f3f1ec;
			--muted: #9aa3ab;
			--accent: #f2a66a;
			--accent-ink: #1a1006;
			--gold: #f2c14e;
			--silver: #c9d1d9;
			--bronze: #d08a52;
			--serif: 'DM Serif Display', Georgia, serif;
			--sans: 'Anuphan', system-ui, sans-serif;
		}
		* {
			box-sizing: border-box;
		}
		html,
		body {
			margin: 0;
			color: var(--text);
			font-family: var(--sans);
		}
		body {
			min-height: 100vh;
			background:
				radial-gradient(1200px 500px at 20% -10%, #2a1a10 0%, transparent 60%),
				radial-gradient(900px 600px at 90% 40%, #0f2a2e 0%, transparent 60%),
				var(--bg);
		}
		button {
			font-family: inherit;
			cursor: pointer;
		}
		a {
			color: inherit;
		}
		.btn {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 8px;
			border: 0;
			border-radius: 4px;
			padding: 14px 24px;
			font-weight: 700;
			font-size: 15px;
			text-decoration: none;
		}
		.btn-accent {
			background: var(--accent);
			color: var(--accent-ink);
		}
		.btn-accent:hover {
			filter: brightness(1.08);
		}
		.btn-ghost {
			background: transparent;
			color: var(--text);
			border: 1px solid #3b434b;
		}
		.btn-ghost:hover {
			border-color: var(--accent);
			color: var(--accent);
		}
		.btn:disabled {
			opacity: 0.4;
			cursor: not-allowed;
		}
	}
</style>
