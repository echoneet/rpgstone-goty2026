<script lang="ts">
	import Cover from '#lib/Cover.svelte';
	import { drawShareImage } from '#lib/shareImage.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const RANK_COLORS = ['var(--gold)', 'var(--silver)', 'var(--bronze)'];
	const when = $derived(
		new Date(data.submittedAt).toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' })
	);

	// ---- share my picks (image built in the browser from the ballot data) ----
	let shareState = $state<'idle' | 'busy' | 'copied' | 'saved' | 'error'>('idle');
	const makeImage = () => drawShareImage(data.user.username, data.categories);
	async function copyImage() {
		shareState = 'busy';
		try {
			// Pass a promise so Safari keeps the click's permission while the image is drawn.
			await navigator.clipboard.write([new ClipboardItem({ 'image/png': makeImage() })]);
			shareState = 'copied';
		} catch {
			await saveImage(); // clipboard images not supported → download instead
		}
	}
	async function saveImage() {
		shareState = 'busy';
		try {
			const url = URL.createObjectURL(await makeImage());
			const a = Object.assign(document.createElement('a'), { href: url, download: 'goty-2026-my-picks.png' });
			a.click();
			setTimeout(() => URL.revokeObjectURL(url), 10_000);
			shareState = 'saved';
		} catch {
			shareState = 'error';
		}
	}
</script>

<div class="me" title={data.user.username}>
	{#if data.user.avatarUrl}
		<img src={data.user.avatarUrl} alt="" />
	{:else}
		<span class="initial">{data.user.username.slice(0, 1).toUpperCase()}</span>
	{/if}
	<span>{data.user.username}</span>
</div>

<main>
	<div class="kicker">RPG Stone · GOTY 2026</div>
	<h1>คุณโหวตไปแล้ว</h1>
	<p class="lead">ขอบคุณ {data.user.username} ที่ร่วมโหวต บัตรของคุณส่งเมื่อ {when}{#if data.open}{' '}แก้ไขคำตอบได้จนกว่าจะปิดโหวต{/if}</p>

	<div class="share">
		<button class="btn btn-accent" disabled={shareState === 'busy'} onclick={copyImage}>แชร์อันดับของฉัน (คัดลอกรูป)</button>
		<button class="btn btn-ghost" disabled={shareState === 'busy'} onclick={saveImage}>บันทึกรูป</button>
		{#if data.open}
			<form method="post" action="?/edit"><button class="btn btn-ghost">แก้ไขคำตอบ</button></form>
		{/if}
		<span class="sharemsg" aria-live="polite">
			{#if shareState === 'busy'}กำลังสร้างรูป…{:else if shareState === 'copied'}คัดลอกรูปแล้ว วางในแชตได้เลย{:else if shareState === 'saved'}บันทึกรูปแล้ว{:else if shareState === 'error'}สร้างรูปไม่สำเร็จ{/if}
		</span>
	</div>
	{#if form?.message}<div class="err">{form.message}</div>{/if}

	{#each data.categories as c (c.slug)}
		<section class="cat">
			<h2>{c.name}</h2>
			{#if c.slots.length === 0}
				<div class="empty">ไม่ได้เลือกเกมในหมวดนี้</div>
			{:else}
				<ol>
					{#each c.slots as s (s.rank)}
						<li style="--rank:{RANK_COLORS[s.rank - 1]}">
							<div class="medal">{s.rank}</div>
							<div class="thumb"><Cover name={s.name} url={s.coverUrl} /></div>
							<div class="gname">{s.name}</div>
						</li>
					{/each}
				</ol>
			{/if}
		</section>
	{/each}

	<footer>
		<form method="post" action="/signout"><button class="linkbtn">ออกจากระบบ</button></form>
	</footer>
</main>

<style>
	.me {
		position: absolute;
		top: 16px;
		left: 20px;
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 600;
		font-size: 14px;
	}
	.me img,
	.me .initial {
		width: 28px;
		height: 28px;
		border-radius: 50%;
	}
	.me .initial {
		display: grid;
		place-items: center;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 13px;
	}
	main {
		max-width: 880px;
		margin: 0 auto;
		padding: 64px 24px;
	}
	.kicker {
		color: var(--accent);
		font-weight: 700;
		letter-spacing: 0.12em;
		font-size: 13px;
	}
	h1 {
		font-size: clamp(36px, 6vw, 60px);
		margin: 8px 0 12px;
	}
	.lead {
		color: #d8d5ce;
		line-height: 1.6;
		margin: 0 0 36px;
	}
	.cat {
		background: rgba(20, 24, 28, 0.9);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 22px;
		margin-bottom: 18px;
	}
	h2 {
		margin: 0 0 14px;
		font-size: 20px;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.medal {
		flex: none;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-family: var(--serif);
		font-size: 19px;
		color: #111;
		background: var(--rank);
	}
	.thumb {
		position: relative;
		width: 48px;
		height: 48px;
		border-radius: 4px;
		overflow: hidden;
		flex: none;
		font-size: 0;
	}
	.thumb :global(.art) {
		font-size: 0;
	}
	.gname {
		font-weight: 700;
		font-size: 17px;
	}
	.empty {
		color: var(--muted);
		font-size: 14px;
	}
	.share {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		align-items: center;
		margin: 0 0 28px;
	}
	.err {
		color: #ff8a80;
		margin: -16px 0 24px;
	}
	.sharemsg {
		color: var(--muted);
		font-size: 14px;
	}
	footer {
		margin-top: 32px;
	}
	.linkbtn {
		background: none;
		border: 0;
		color: var(--accent);
		padding: 0;
		text-decoration: underline;
	}
</style>
