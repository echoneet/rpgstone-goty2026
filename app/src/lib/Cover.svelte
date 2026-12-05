<script lang="ts">
	let { name, url = null }: { name: string; url?: string | null } = $props();

	// Placeholder art until IGDB covers are imported: a stable gradient from the name.
	const hue = $derived([...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
</script>

{#if url}
	<img src={url} alt="" loading="lazy" />
{:else}
	<div class="art" style="--h:{hue}">{name}</div>
{/if}

<style>
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.art {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: flex-end;
		padding: 14px;
		font-family: var(--serif);
		font-size: 24px;
		line-height: 1.05;
		color: rgba(255, 255, 255, 0.92);
		text-shadow: 0 2px 20px rgba(0, 0, 0, 0.5);
		background: linear-gradient(
			150deg,
			hsl(var(--h) 45% 32%),
			hsl(calc(var(--h) + 40) 40% 14%)
		);
	}
</style>
