<script lang="ts">
	import { enhance } from '$app/forms';
	import Cover from '#lib/Cover.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const RANK_COLORS = ['var(--gold)', 'var(--silver)', 'var(--bronze)'];

	const notFilled = $derived(data.categories.filter((c) => c.picks.length < 3));
	const lastSlug = $derived(data.categories.at(-1)?.slug ?? '');
	let submitting = $state(false);
	let dialogOpen = $state(false);
	const fmtDate = (d: string) =>
		new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<header class="top">
	<div class="me" title={data.user.username}>
		{#if data.user.avatarUrl}
			<img src={data.user.avatarUrl} alt="" />
		{:else}
			<span class="initial">{data.user.username.slice(0, 1).toUpperCase()}</span>
		{/if}
		<span>{data.user.username}</span>
	</div>
</header>

<main>
	<div class="kicker">RPG Stone · GOTY 2026</div>
	{#if data.editing}
		<h1>แก้ไขคำตอบ</h1>
		<p class="lead">
			กด “แก้ไข” ในหมวดที่ต้องการเปลี่ยน แล้วกด <b>ส่งโหวตอีกครั้ง</b> เพื่อยืนยัน
			ระหว่างนี้คะแนนจะนับตามคำตอบล่าสุดที่บันทึกไว้
		</p>
	{:else}
		<h1>ตรวจสอบก่อนส่งโหวต</h1>
		<p class="lead">ดูอันดับของคุณในทุกหมวดอีกครั้ง ส่งแล้วยังกลับมาแก้ไขได้จนกว่าจะปิดโหวต</p>
	{/if}

	{#if notFilled.length > 0}
		<div class="warn">ยังมี {notFilled.length} หมวดที่เลือกไม่ครบ 3 อันดับ</div>
	{/if}

	<div class="cats">
	{#each data.categories as c (c.slug)}
		<section class="cat" class:partial={c.picks.length < 3}>
			<div class="chead">
				<h2>{c.name}</h2>
				<a class="edit" href="/vote/{c.slug}">แก้ไข</a>
			</div>
			<ol>
				{#each [1, 2, 3] as rank (rank)}
					{@const p = c.picks.find((x) => x.rank === rank)}
					<li style="--rank:{RANK_COLORS[rank - 1]}">
						<div class="medal" class:off={!p}>{rank}</div>
						{#if p}
							<div class="thumb"><Cover name={p.name} url={p.coverUrl} /></div>
							<div>
								<div class="gname">{p.name}</div>
								{#if p.releaseDate}<div class="date">วางจำหน่าย {fmtDate(p.releaseDate)}</div>{/if}
							</div>
						{:else}
							<div class="empty">ยังไม่ได้เลือก</div>
						{/if}
					</li>
				{/each}
			</ol>
		</section>
	{/each}
	</div>

	{#if form?.message}<div class="err">{form.message}</div>{/if}

	<div class="actions">
		<a class="btn btn-ghost" href="/vote/{lastSlug}">← กลับไปแก้</a>
		<button class="btn btn-accent" disabled={!data.open} onclick={() => (dialogOpen = true)}
			>{data.editing ? 'ส่งโหวตอีกครั้ง ✓' : 'ส่งโหวต ✓'}</button
		>
	</div>
	{#if !data.open}<div class="err">ปิดการโหวตแล้ว</div>{/if}
</main>

{#if dialogOpen}
	<div
		class="backdrop"
		role="presentation"
		onclick={(e) => e.target === e.currentTarget && !submitting && (dialogOpen = false)}
	>
		<div class="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
			<h3 id="confirm-title">{data.editing ? 'ยืนยันส่งคำตอบที่แก้ไข?' : 'ยืนยันส่งโหวต?'}</h3>
			<p>
				{data.editing ? 'จะโพสต์บัตรที่แก้ไขแล้ว' : 'จะโพสต์แจ้ง'}ในช่อง Discord ของ RPG Stone
				กลับมาแก้ไขได้จนกว่าจะปิดโหวต
			</p>
			{#if notFilled.length > 0}
				<p class="mwarn">ยังมี {notFilled.length} หมวดที่เลือกไม่ครบ 3 อันดับ</p>
			{/if}
			<form
				method="post"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						submitting = false;
						dialogOpen = false;
						await update();
					};
				}}
			>
				<div class="macts">
					<button type="button" class="btn btn-ghost" disabled={submitting} onclick={() => (dialogOpen = false)}
						>ยกเลิก</button
					>
					<button class="btn btn-accent" disabled={submitting}>
						{submitting ? 'กำลังส่ง…' : 'ยืนยันส่ง'}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.top {
		position: absolute;
		top: 16px;
		left: 20px;
	}
	.me {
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
		padding: 64px 24px 48px;
	}
	.kicker {
		color: var(--accent);
		font-weight: 700;
		letter-spacing: 0.12em;
		font-size: 13px;
	}
	h1 {
		font-size: clamp(32px, 6vw, 54px);
		margin: 8px 0 12px;
	}
	.lead {
		color: #d8d5ce;
		line-height: 1.6;
		margin: 0 0 24px;
	}
	.warn {
		background: rgba(242, 166, 106, 0.1);
		border: 1px solid rgba(242, 166, 106, 0.5);
		color: var(--accent);
		border-radius: 6px;
		padding: 12px 16px;
		margin-bottom: 18px;
	}
	.cats {
		display: grid;
		gap: 14px;
	}
	.cat {
		background: rgba(20, 24, 28, 0.9);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 20px 22px;
		min-width: 0;
	}
	/* Desktop: two columns of categories */
	@media (min-width: 960px) {
		main {
			max-width: 1200px;
		}
		.cats {
			grid-template-columns: 1fr 1fr;
		}
	}
	.cat.partial {
		border-color: rgba(242, 166, 106, 0.55);
	}
	.chead {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		margin-bottom: 12px;
	}
	h2 {
		margin: 0;
		font-size: 19px;
	}
	.edit {
		color: var(--accent);
		font-size: 14px;
		font-weight: 600;
	}
	ol {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	li {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 44px;
	}
	.medal {
		flex: none;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-family: var(--serif);
		font-size: 18px;
		color: #111;
		background: var(--rank);
	}
	.medal.off {
		opacity: 0.3;
	}
	.thumb {
		position: relative;
		width: 44px;
		height: 44px;
		border-radius: 4px;
		overflow: hidden;
		flex: none;
	}
	.thumb :global(.art) {
		font-size: 0;
	}
	.gname {
		font-weight: 700;
		font-size: 16px;
		overflow-wrap: anywhere;
	}
	.date {
		font-size: 13px;
		color: var(--muted);
	}
	.empty {
		color: #5e6770;
	}
	.actions {
		position: sticky;
		bottom: max(16px, env(safe-area-inset-bottom));
		margin-top: 28px;
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
	.actions .btn {
		box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
	}
	.actions .btn-ghost {
		background: rgba(14, 17, 20, 0.92);
	}
	.actions .btn-accent {
		min-width: 220px;
	}
	.backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.7);
		display: grid;
		place-items: center;
		z-index: 50;
		padding: 20px;
	}
	.modal {
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 8px;
		width: min(440px, 100%);
		padding: 28px;
	}
	.modal h3 {
		font-size: 24px;
		margin: 0 0 10px;
	}
	.modal p {
		line-height: 1.6;
		margin: 0 0 10px;
		color: #d8d5ce;
	}
	.mwarn {
		color: var(--accent) !important;
	}
	.macts {
		display: flex;
		gap: 10px;
		justify-content: flex-end;
		margin-top: 18px;
	}
	.err {
		color: #ff8a7a;
		margin-top: 12px;
	}
	@media (max-width: 600px) {
		.actions .btn-accent {
			flex: 1;
			min-width: 0;
		}
	}
</style>
