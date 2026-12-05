<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const errors: Record<string, string> = {
		state: 'การเข้าสู่ระบบหมดเวลา ลองใหม่อีกครั้ง',
		discord: 'เข้าสู่ระบบด้วย Discord ไม่สำเร็จ ลองใหม่อีกครั้ง',
		rate: 'ลองเข้าสู่ระบบบ่อยเกินไป รอสักครู่แล้วลองใหม่'
	};
	const errorText = $derived(
		data.error === 'age'
			? `บัญชี Discord ต้องมีอายุอย่างน้อย ${data.minAgeDays} วันจึงจะโหวตได้`
			: data.error
				? (errors[data.error] ?? 'เกิดข้อผิดพลาด')
				: null
	);
</script>

<main>
	<div class="wall" aria-hidden="true">
		{#each data.covers as c (c.coverUrl)}
			<img src={c.coverUrl} alt="" loading="lazy" />
		{/each}
	</div>

	<section class="panel">
		<div class="by">RPG Stone</div>
		<h1>Game of the Year <span>2026</span></h1>

		{#if errorText}<div class="err">{errorText}</div>{/if}

		{#if data.discord}
			<a class="btn discord" href="/auth/discord?next={encodeURIComponent(data.next)}">
				<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"
					><path
						fill="currentColor"
						d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.9-9.6-3.6-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"
					/></svg
				>
				Discord
			</a>
		{:else if !data.devLogin}
			<div class="err">ยังไม่ได้ตั้งค่าการเข้าสู่ระบบด้วย Discord</div>
		{/if}

		{#if data.devLogin}
			<form method="post" action="?/dev" class="dev">
				<div class="devlabel">โหมดทดสอบ (เฉพาะเครื่องนักพัฒนา)</div>
				<input type="hidden" name="next" value={data.next} />
				<input name="name" placeholder="ชื่อผู้โหวตทดสอบ" maxlength="32" required />
				<button class="btn btn-ghost">เข้าสู่ระบบทดสอบ</button>
				{#if form?.message}<div class="err">{form.message}</div>{/if}
			</form>
		{/if}
	</section>
</main>

<style>
	main {
		min-height: 100vh;
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(360px, 1fr);
		background: var(--bg);
	}
	.wall {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		align-content: center;
		gap: 6px;
		padding: 6px;
		max-height: 100vh;
		overflow: hidden;
		-webkit-mask-image: linear-gradient(to right, #000 55%, transparent);
		mask-image: linear-gradient(to right, #000 55%, transparent);
	}
	.wall img {
		width: 100%;
		aspect-ratio: 3 / 4;
		object-fit: cover;
		display: block;
		filter: saturate(0.75) brightness(0.7);
	}
	.panel {
		align-self: center;
		max-width: 460px;
		padding: 48px 40px;
	}
	.by {
		font-weight: 600;
		color: var(--muted);
		font-size: 15px;
	}
	h1 {
		font-family: var(--serif);
		font-weight: 400;
		font-size: clamp(44px, 5.4vw, 68px);
		line-height: 1;
		margin: 10px 0 32px;
	}
	h1 span {
		color: var(--accent);
	}
	.discord {
		width: 100%;
		background: #5865f2;
		color: #fff;
	}
	.discord:hover {
		background: #4752c4;
	}
	.err {
		color: #ff8a7a;
		margin: 0 0 16px;
		font-size: 14px;
	}
	.dev {
		margin-top: 32px;
		padding-top: 20px;
		border-top: 1px dashed var(--line);
		display: grid;
		gap: 10px;
	}
	.devlabel {
		font-size: 12px;
		color: var(--muted);
	}
	input {
		background: #0e1114;
		border: 1px solid #39414a;
		color: var(--text);
		padding: 12px;
		border-radius: 4px;
		font: inherit;
	}
	@media (max-width: 820px) {
		main {
			grid-template-columns: 1fr;
			grid-template-rows: auto 1fr;
		}
		.wall {
			grid-template-columns: repeat(6, 1fr);
			max-height: 34vh;
			align-content: start;
			-webkit-mask-image: linear-gradient(to bottom, #000 40%, transparent);
			mask-image: linear-gradient(to bottom, #000 40%, transparent);
		}
		.panel {
			align-self: start;
			max-width: none;
			padding: 8px 24px 40px;
		}
	}
</style>
