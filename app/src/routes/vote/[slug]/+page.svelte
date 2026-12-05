<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import Cover from '#lib/Cover.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type G = (typeof data.games)[number];
	const RANK_COLORS = ['var(--gold)', 'var(--silver)', 'var(--bronze)'];

	// ---- picks (autosaved) ----
	let picks = $state<number[]>([]);
	let loadedFor = '';
	$effect.pre(() => {
		// Reset local picks when navigating to another category.
		if (loadedFor !== data.category.slug) {
			loadedFor = data.category.slug;
			picks = [...data.picks];
		}
	});

	const byId = $derived(new Map(data.games.map((g) => [g.id, g])));
	const pickedGames = $derived(picks.map((id) => byId.get(id)).filter((g): g is G => !!g));
	const doneCount = $derived(
		data.categories.filter((c) =>
			c.slug === data.category.slug ? picks.length === 3 : c.picked === 3
		).length
	);

	let saveState = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let saveError = $state('');
	let saveTimer: ReturnType<typeof setTimeout> | undefined;
	let inflight: Promise<void> | null = null;

	function scheduleSave() {
		saveState = 'saving';
		clearTimeout(saveTimer);
		saveTimer = setTimeout(() => (inflight = doSave()), 350);
	}
	async function doSave() {
		const res = await fetch('/api/picks', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ category: data.category.slug, gameIds: picks })
		}).catch(() => null);
		if (res?.ok) {
			saveState = 'saved';
		} else {
			saveState = 'error';
			saveError = res ? ((await res.json().catch(() => null))?.message ?? 'บันทึกไม่สำเร็จ') : 'ออฟไลน์อยู่';
		}
	}
	async function flushSave() {
		if (saveState === 'saving') {
			clearTimeout(saveTimer);
			inflight = doSave();
		}
		await inflight;
	}

	function toggle(g: G) {
		const i = picks.indexOf(g.id);
		if (i >= 0) picks.splice(i, 1);
		else if (picks.length < 3) picks.push(g.id);
		else return;
		scheduleSave();
	}

	// ---- drag & drop reorder (pointer events: mouse + touch) ----
	let slotEls: HTMLElement[] = $state([]);
	let drag = $state<{ from: number; over: number; x0: number; y0: number; dx: number; dy: number } | null>(
		null
	);

	// Mouse: drag starts at once. Touch: hold ~250 ms, then drag (a quick swipe still scrolls the page).
	let press: { i: number; x0: number; y0: number; timer: ReturnType<typeof setTimeout> } | null = null;

	function slotDown(i: number, e: PointerEvent) {
		if (!picks[i] || e.button !== 0 || (e.target as HTMLElement).closest('.x')) return;
		if (e.pointerType === 'mouse') {
			e.preventDefault();
			drag = { from: i, over: i, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 };
			return;
		}
		const { clientX: x0, clientY: y0 } = e;
		press = {
			i,
			x0,
			y0,
			timer: setTimeout(() => {
				press = null;
				drag = { from: i, over: i, x0, y0, dx: 0, dy: 0 };
				navigator.vibrate?.(15);
			}, 250)
		};
	}
	function cancelPress() {
		if (press) clearTimeout(press.timer);
		press = null;
	}
	$effect(() => {
		// While dragging by touch, stop the page from scrolling.
		const stop = (e: TouchEvent) => drag && e.preventDefault();
		window.addEventListener('touchmove', stop, { passive: false });
		return () => window.removeEventListener('touchmove', stop);
	});

	function dragMove(e: PointerEvent) {
		if (press && Math.hypot(e.clientX - press.x0, e.clientY - press.y0) > 8) cancelPress();
		if (!drag) return;
		drag.dx = e.clientX - drag.x0;
		drag.dy = e.clientY - drag.y0;
		let best = drag.from;
		let bestDist = Infinity;
		for (let i = 0; i < picks.length; i++) {
			const r = slotEls[i]?.getBoundingClientRect();
			if (!r) continue;
			const d = Math.hypot(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
			if (d < bestDist) [best, bestDist] = [i, d];
		}
		drag.over = best;
	}
	function dragEnd() {
		cancelPress();
		if (!drag) return;
		const { from, over } = drag;
		drag = null;
		if (from !== over) {
			const [id] = picks.splice(from, 1);
			picks.splice(over, 0, id);
			scheduleSave();
		}
	}

	// ---- add a game modal ----
	let addOpen = $state(false);
	let addQuery = $state('');
	let addPlatform = $state('');
	let addSel = $state<number[]>([]);
	let addBusy = $state(false);
	let addError = $state('');
	const inList = $derived(new Set(data.games.map((g) => g.id)));
	type CatalogGame = { id: number; name: string; developer: string | null; platforms: string[]; releaseDate: string | null };
	const PAGE_SIZE = 100;
	let catalogList = $state<CatalogGame[] | null>(null);
	let catalogError = $state(false);
	async function loadCatalog() {
		if (catalogList) return;
		catalogError = false;
		const res = await fetch('/api/catalog').catch(() => null);
		if (res?.ok) catalogList = await res.json();
		else catalogError = true;
	}
	const catalogPlatforms = $derived([...new Set((catalogList ?? []).flatMap((g) => g.platforms))].sort());
	const catalogMatches = $derived.by(() => {
		const q = addQuery.trim().toLowerCase();
		return (catalogList ?? []).filter(
			(g) =>
				(!q || g.name.toLowerCase().includes(q) || g.developer?.toLowerCase().includes(q)) &&
				(!addPlatform || g.platforms.includes(addPlatform))
		);
	});
	// Render in pages; the next page appears when the list is scrolled near its bottom.
	let showCount = $state(PAGE_SIZE);
	let catalogEl = $state<HTMLElement>();
	$effect(() => {
		void addQuery;
		void addPlatform;
		showCount = PAGE_SIZE;
		if (catalogEl) catalogEl.scrollTop = 0;
	});
	const catalogShown = $derived(catalogMatches.slice(0, showCount));
	function onCatalogScroll(e: Event) {
		const el = e.currentTarget as HTMLElement;
		if (showCount < catalogMatches.length && el.scrollTop + el.clientHeight >= el.scrollHeight - 300)
			showCount += PAGE_SIZE;
	}
	function openAdd() {
		addSel = [];
		addQuery = '';
		addError = '';
		addOpen = true;
		void loadCatalog();
	}
	async function confirmAdd() {
		addBusy = true;
		addError = '';
		const res = await fetch('/api/added', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ category: data.category.slug, gameIds: addSel })
		}).catch(() => null);
		addBusy = false;
		if (!res?.ok) {
			addError = (await res?.json().catch(() => null))?.message ?? 'เพิ่มเกมไม่สำเร็จ';
			return;
		}
		addOpen = false;
		await invalidateAll();
	}

	// ---- submit ----
	let leaving = $state(false);
	// Save any pending picks, then go to the review screen.
	async function goReview() {
		leaving = true;
		await flushSave();
		await goto('/review');
		leaving = false;
	}

	const fmtDate = (d: string | null) =>
		d ? new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

	// ---- category chip strip: wheel / arrow scrolling, keep current chip in view ----
	let chipsEl: HTMLElement | undefined = $state();
	let chipLeft = $state(false);
	let chipRight = $state(false);
	let chipsCentered = false;
	function updateChipArrows() {
		if (!chipsEl) return;
		chipLeft = chipsEl.scrollLeft > 4;
		chipRight = chipsEl.scrollLeft + chipsEl.clientWidth < chipsEl.scrollWidth - 4;
	}
	function scrollChips(dir: number) {
		chipsEl?.scrollBy({ left: dir * chipsEl.clientWidth * 0.7, behavior: 'smooth' });
	}
	function chipWheel(e: WheelEvent) {
		// Mouse wheel (vertical) scrolls the strip sideways; trackpad sideways swipes work as is.
		if (!chipsEl || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
		if (chipsEl.scrollWidth <= chipsEl.clientWidth) return;
		e.preventDefault();
		chipsEl.scrollLeft += e.deltaY;
	}
	$effect(() => {
		void data.category.slug;
		const el0 = chipsEl;
		const smooth = chipsCentered; // jump on first load, glide when switching category
		chipsCentered = true;
		const cur = el0?.querySelector<HTMLElement>('.chip.cur');
		if (el0 && cur) {
			const target = cur.offsetLeft - (el0.clientWidth - cur.offsetWidth) / 2;
			el0.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'instant' });
		}
		updateChipArrows();
		const ro = new ResizeObserver(updateChipArrows);
		const el = chipsEl;
		if (el) {
			ro.observe(el);
			el.addEventListener('wheel', chipWheel, { passive: false });
		}
		return () => {
			ro.disconnect();
			el?.removeEventListener('wheel', chipWheel);
		};
	});

	let catMenu = $state(false);
	let userMenu = $state(false);
	function closeMenus(e: MouseEvent) {
		const t = e.target as HTMLElement;
		if (!t.closest('.mewrap')) userMenu = false;
		if (!t.closest('.menuwrap')) catMenu = false;
	}
</script>

<svelte:window onclick={closeMenus} onpointermove={dragMove} onpointerup={dragEnd} onpointercancel={dragEnd} />

<!-- sticky orange vote bar -->
<header class="votebar">
	<div class="bar-row">
		<div class="left">
			<div class="mewrap">
				<button
					class="me"
					title={data.user.username}
					aria-haspopup="menu"
					aria-expanded={userMenu}
					onclick={() => (userMenu = !userMenu)}
				>
					{#if data.user.avatarUrl}
						<img src={data.user.avatarUrl} alt="" />
					{:else}
						<span class="initial">{data.user.username.slice(0, 1).toUpperCase()}</span>
					{/if}
					<span class="uname">{data.user.username}</span>
					<span class="caret">▾</span>
				</button>
				{#if userMenu}
					<div class="usermenu" role="menu">
						<form method="post" action="/signout">
							<button role="menuitem">ออกจากระบบ</button>
						</form>
					</div>
				{/if}
			</div>
			<div class="label">GOTY 2026 · VOTE</div>
		</div>
		<nav class="pn">
			<a class="navbtn" class:off={!data.prev} href={data.prev ? `/vote/${data.prev.slug}` : undefined}
				>← ก่อนหน้า</a
			>
			<div class="menuwrap">
				<button class="navbtn strong" onclick={() => (catMenu = !catMenu)}>ดูทุกหมวด ▾</button>
				{#if catMenu}
					<div class="menu">
						{#each data.categories as c (c.slug)}
							<a href="/vote/{c.slug}" onclick={() => (catMenu = false)} class:cur={c.slug === data.category.slug}>
								<span>{c.name}</span>
								<span class="mstat"
									>{(c.slug === data.category.slug ? picks.length : c.picked) === 3
										? '✓'
										: `${c.slug === data.category.slug ? picks.length : c.picked}/3`}</span
								>
							</a>
						{/each}
					</div>
				{/if}
			</div>
			<a class="navbtn" class:off={!data.next} href={data.next ? `/vote/${data.next.slug}` : undefined}
				>ถัดไป →</a
			>
		</nav>
		<div class="right">
			<div class="done"><span class="donelbl">หมวดที่เสร็จ</span> <b>{doneCount}/{data.categories.length}</b></div>
			<button class="sendbtn" disabled={!data.open || leaving} onclick={goReview}>ส่งโหวต</button>
		</div>
	</div>
	<div class="segments">
		{#each data.categories as c (c.slug)}
			{@const n = c.slug === data.category.slug ? picks.length : c.picked}
			<i class:full={n === 3} class:part={n > 0 && n < 3} class:cur={c.slug === data.category.slug}></i>
		{/each}
	</div>
	<div class="chipwrap">
	{#if chipLeft}<button class="chipnav l" aria-label="เลื่อนซ้าย" onclick={() => scrollChips(-1)}>‹</button>{/if}
	<nav class="chips" aria-label="หมวดทั้งหมด" bind:this={chipsEl} onscroll={updateChipArrows}>
		{#each data.categories as c, i (c.slug)}
			{@const n = c.slug === data.category.slug ? picks.length : c.picked}
			{@const cur = c.slug === data.category.slug}
			<a
				class="chip"
				class:cur
				class:done={n === 3}
				href="/vote/{c.slug}"
				aria-current={cur ? 'page' : undefined}
			>
				<span class="dot">{n === 3 ? '✓' : i + 1}</span>
				{c.name}
				<span class="cnt">{n}/3</span>
			</a>
		{/each}
	</nav>
	{#if chipRight}<button class="chipnav r" aria-label="เลื่อนขวา" onclick={() => scrollChips(1)}>›</button>{/if}
	</div>
</header>

<main>
	{#if !data.open}
		<div class="closed">ปิดการโหวตแล้ว ขอบคุณที่ร่วมสนุก</div>
	{/if}
	{#if data.editing && data.open}
		<div class="closed editing">กำลังแก้ไขคำตอบ — อย่าลืมกด <b>ส่งโหวต</b> อีกครั้งเพื่อยืนยัน</div>
	{/if}

	<section class="hero">
		<div class="catno">
			หมวดที่ {data.categories.findIndex((c) => c.slug === data.category.slug) + 1} จาก {data.categories.length}
		</div>
		<h1>{data.category.name}</h1>
		<p>{data.category.description}</p>
	</section>

	<!-- your top 3 -->
	<section class="ranking">
		<div class="rhead">
			<h2>3 อันดับของคุณ</h2>
			<span class="save {saveState}">
				{#if saveState === 'saving'}กำลังบันทึก…{:else if saveState === 'saved'}บันทึกแล้ว{:else if saveState === 'error'}{saveError}{/if}
			</span>
		</div>
		<div class="slots" role="list">
			{#each [0, 1, 2] as i (i)}
				{@const g = pickedGames[i]}
				<div
					class="slot"
					role="listitem"
					aria-label={g ? `อันดับ ${i + 1}: ${g.name} (ลากเพื่อเรียงลำดับ)` : undefined}
					onpointerdown={(e) => slotDown(i, e)}
					oncontextmenu={(e) => g && e.preventDefault()}
					class:filled={!!g}
					class:dragging={drag?.from === i}
					class:target={drag && drag.over === i && drag.from !== i}
					style="--rank:{RANK_COLORS[i]};{drag?.from === i
						? `transform:translate(${drag.dx}px,${drag.dy}px)`
						: ''}"
					bind:this={slotEls[i]}
				>
					{#if g}<span class="handle" aria-hidden="true">⠿</span>{/if}
					<div class="medal">{i + 1}</div>
					<div class="info">
						<div class="lbl">อันดับ {i + 1}</div>
						<div class="name" class:empty={!g}>{g?.name ?? 'ยังไม่ได้เลือก'}</div>
					</div>
					{#if g}
						<button class="x" aria-label="เอาออก" onclick={() => toggle(g)}>✕</button>
					{/if}
				</div>
			{/each}
		</div>
	</section>

	<section class="grid">
		{#each data.games as g (g.id)}
			{@const rank = picks.indexOf(g.id)}
			{@const blocked = !data.open || (rank < 0 && picks.length >= 3)}
			<div
				class="card"
				class:picked={rank >= 0}
				class:blocked
				style="--rank:{RANK_COLORS[rank] ?? 'transparent'}"
				role="button"
				tabindex={blocked ? -1 : 0}
				aria-pressed={rank >= 0}
				aria-disabled={blocked}
				onclick={() => !blocked && toggle(g)}
				onkeydown={(e) => {
					if ((e.key === 'Enter' || e.key === ' ') && !blocked) {
						e.preventDefault();
						toggle(g);
					}
				}}
			>
				<div class="cover">
					<Cover name={g.name} url={g.coverUrl} />
					{#if rank >= 0}<div class="badge">{rank + 1}</div>{/if}
					{#if g.addedByMe}<div class="added">เพิ่มโดยคุณ</div>{/if}
				</div>
				<div class="pick">
					{#if rank >= 0}อันดับ {rank + 1} · เอาออก{:else if picks.length >= 3}ครบ 3 อันดับแล้ว{:else}เลือก{/if}
				</div>
				<h3>{g.name}</h3>
				<div class="dev">{g.developer}{g.publisher && g.publisher !== g.developer ? ` / ${g.publisher}` : ''}</div>
				{#if g.platforms.length}
					<div class="meta">{#each g.platforms as p (p)}<span class="plat">{p}</span>{/each}</div>
				{/if}
				{#if g.releaseDate}<div class="date">{fmtDate(g.releaseDate)}</div>{/if}
			</div>
		{/each}
		{#if data.open}
			<button class="addcard" onclick={openAdd}><span>+</span>เพิ่มเกม</button>
		{/if}
	</section>

	<nav class="bottomnav">
		{#if data.prev}<a class="btn btn-ghost" href="/vote/{data.prev.slug}"
				>← <span class="pname">{data.prev.name}</span></a
			>{:else}<span></span>{/if}
		{#if data.next}
			<a class="btn btn-accent" href="/vote/{data.next.slug}">{data.next.name} →</a>
		{:else}
			<button class="btn btn-accent" disabled={!data.open || leaving} onclick={goReview}
				>ส่งโหวตทุกหมวด ✓</button
			>
		{/if}
	</nav>

</main>

<!-- add a game -->
{#if addOpen}
	<div class="backdrop" role="presentation" onclick={(e) => e.target === e.currentTarget && (addOpen = false)}>
		<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="add-title">
			<h3 id="add-title">เพิ่มเกม</h3>
			<div class="addtools">
				<input class="search" placeholder="ค้นหาชื่อเกมหรือผู้พัฒนา" bind:value={addQuery} />
				{#if catalogPlatforms.length}
					<select bind:value={addPlatform}>
						<option value="">ทุกแพลตฟอร์ม</option>
						{#each catalogPlatforms as p (p)}<option>{p}</option>{/each}
					</select>
				{/if}
			</div>
			<ul class="catalog" bind:this={catalogEl} onscroll={onCatalogScroll}>
				{#each catalogShown as g (g.id)}
					{@const already = inList.has(g.id)}
					<li class:dis={already}>
						<label>
							<input
								type="checkbox"
								disabled={already}
								checked={already || addSel.includes(g.id)}
								onchange={(e) =>
									(addSel = e.currentTarget.checked
										? [...addSel, g.id]
										: addSel.filter((x) => x !== g.id))}
							/>
							<span class="cname">{g.name}</span>
							<span class="cdev">{g.developer}</span>
							{#if g.platforms.length}<span class="cplat">{g.platforms.join(' · ')}</span>{/if}
							{#if g.releaseDate}<span class="cdate">{fmtDate(g.releaseDate)}</span>{/if}
							{#if already}<span class="inlist">อยู่ในรายการแล้ว</span>{/if}
						</label>
					</li>
				{:else}
					<li class="none">
						{#if catalogError}โหลดรายชื่อเกมไม่สำเร็จ <button class="linkbtn" onclick={loadCatalog}>ลองใหม่</button>
						{:else if !catalogList}กำลังโหลด…{:else}ไม่พบเกมที่ค้นหา{/if}
					</li>
				{/each}
				{#if catalogMatches.length > showCount}
					<li class="none">แสดง {showCount} จาก {catalogMatches.length} เกม เลื่อนลงเพื่อดูเพิ่ม</li>
				{/if}
			</ul>
			{#if addError}<div class="err">{addError}</div>{/if}
			<div class="acts">
				<button class="btn btn-ghost" onclick={() => (addOpen = false)}>ยกเลิก</button>
				<button class="btn btn-accent" disabled={!addSel.length || addBusy} onclick={confirmAdd}
					>เพิ่ม {addSel.length || ''} เกม</button
				>
			</div>
		</div>
	</div>
{/if}


<style>
	/* vote bar */
	.votebar {
		position: sticky;
		top: 0;
		z-index: 20;
		background: var(--accent);
		color: var(--accent-ink);
	}
	.bar-row {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		padding: 10px 32px;
		font-weight: 700;
		font-size: 14px;
	}
	.left {
		display: flex;
		align-items: center;
		gap: 16px;
		min-width: 0;
	}
	.label {
		letter-spacing: 0.1em;
		opacity: 0.7;
	}
	.pn {
		display: flex;
		gap: 6px;
		align-items: center;
	}
	.navbtn {
		background: transparent;
		border: 0;
		color: var(--accent-ink);
		font: inherit;
		font-weight: 700;
		padding: 6px 12px;
		border-radius: 4px;
		text-decoration: none;
		white-space: nowrap;
	}
	.navbtn:hover:not(.off) {
		background: rgba(0, 0, 0, 0.1);
	}
	.navbtn.off {
		opacity: 0.35;
		pointer-events: none;
	}
	.navbtn.strong {
		background: var(--accent-ink);
		color: var(--accent);
	}
	.menuwrap {
		position: relative;
	}
	.menu {
		position: absolute;
		top: calc(100% + 8px);
		left: 50%;
		transform: translateX(-50%);
		min-width: 280px;
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 6px;
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6);
	}
	.menu a {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		padding: 10px 12px;
		border-radius: 4px;
		color: var(--text);
		text-decoration: none;
		font-weight: 500;
	}
	.menu a:hover,
	.menu a.cur {
		background: var(--panel-2);
	}
	.mstat {
		color: var(--accent);
	}
	.right {
		justify-self: end;
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.mewrap {
		position: relative;
		min-width: 0;
	}
	.me {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		background: transparent;
		border: 0;
		color: inherit;
		font: inherit;
		font-weight: 700;
		padding: 3px 8px 3px 3px;
		border-radius: 999px;
	}
	.me:hover,
	.me[aria-expanded='true'] {
		background: rgba(0, 0, 0, 0.12);
	}
	.caret {
		font-size: 11px;
		opacity: 0.7;
	}
	.usermenu {
		position: absolute;
		top: calc(100% + 8px);
		left: 0;
		min-width: 180px;
		background: var(--panel);
		border: 1px solid var(--line);
		border-radius: 6px;
		padding: 6px;
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6);
		z-index: 30;
	}
	.usermenu button {
		width: 100%;
		text-align: left;
		background: none;
		border: 0;
		color: var(--text);
		font: inherit;
		font-weight: 500;
		padding: 10px 12px;
		border-radius: 4px;
	}
	.usermenu button:hover {
		background: var(--panel-2);
		color: var(--accent);
	}
	.me img,
	.me .initial {
		width: 28px;
		height: 28px;
		border-radius: 50%;
		flex: none;
	}
	.me .initial {
		display: grid;
		place-items: center;
		background: var(--accent-ink);
		color: var(--accent);
		font-size: 13px;
	}
	.uname {
		max-width: 160px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sendbtn {
		border: 0;
		border-radius: 4px;
		background: var(--accent-ink);
		color: var(--accent);
		font: inherit;
		font-weight: 700;
		padding: 8px 16px;
		white-space: nowrap;
	}
	.sendbtn:hover:not(:disabled) {
		background: #000;
	}
	.sendbtn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.done b {
		font-family: var(--serif);
		font-size: 22px;
		font-weight: 400;
	}
	.segments {
		display: flex;
		gap: 3px;
		padding: 0 32px 8px;
	}
	.segments i {
		flex: 1;
		height: 5px;
		border-radius: 3px;
		background: rgba(0, 0, 0, 0.2);
	}
	.segments i.part {
		background: rgba(0, 0, 0, 0.5);
	}
	.segments i.full {
		background: var(--accent-ink);
	}
	.segments i.cur {
		outline: 2px solid var(--accent-ink);
		outline-offset: 1px;
	}
	.chipwrap {
		position: relative;
	}
	.chips {
		display: flex;
		gap: 8px;
		padding: 2px 32px 12px;
		overflow-x: auto;
		scrollbar-width: none; /* no scrollbar: the arrows, mouse wheel and touch swipe scroll it */
		overscroll-behavior-x: contain;
	}
	.chips::-webkit-scrollbar {
		display: none;
	}
	.chipnav {
		position: absolute;
		top: 0;
		bottom: 10px;
		width: 44px;
		border: 0;
		font-size: 24px;
		font-weight: 700;
		line-height: 1;
		color: var(--accent-ink);
		z-index: 1;
	}
	.chipnav.l {
		left: 0;
		text-align: left;
		padding-left: 10px;
		background: linear-gradient(90deg, var(--accent) 55%, transparent);
	}
	.chipnav.r {
		right: 0;
		text-align: right;
		padding-right: 10px;
		background: linear-gradient(270deg, var(--accent) 55%, transparent);
	}
	.chip {
		flex: none;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 12px 6px 6px;
		border-radius: 999px;
		border: 1px solid var(--accent-ink);
		background: rgba(255, 255, 255, 0.35);
		color: var(--accent-ink);
		font-size: 13px;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}
	.chip:hover:not(.cur) {
		background: rgba(255, 255, 255, 0.6);
	}
	.chip.cur {
		background: var(--accent-ink);
		color: #fff;
	}
	.dot {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-size: 11px;
		font-weight: 800;
		background: #fff;
		color: var(--accent-ink);
	}
	.chip.done .dot {
		background: var(--accent-ink);
		color: #fff;
	}
	.chip.cur .dot {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.cnt {
		font-size: 11px;
		opacity: 0.75;
	}
	.catno {
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		color: var(--muted);
		margin-bottom: 8px;
	}

	main {
		max-width: 1760px;
		margin: 0 auto;
		padding: 48px 48px 64px;
	}
	.closed {
		background: #3a1d17;
		border: 1px solid #7a3a2c;
		padding: 14px 18px;
		border-radius: 6px;
		margin-bottom: 24px;
	}
	.closed.editing {
		background: #2d2615;
		border-color: #7a6230;
	}
	.hero h1 {
		font-family: var(--serif);
		font-weight: 400;
		font-size: clamp(40px, 6vw, 84px);
		line-height: 1;
		margin: 0 0 16px;
		text-transform: uppercase;
	}
	.hero p {
		max-width: 680px;
		font-size: 18px;
		line-height: 1.6;
		color: #e4e1da;
		margin: 0;
	}

	/* ranking */
	.ranking {
		margin-top: 40px;
	}
	.rhead {
		display: flex;
		align-items: baseline;
		gap: 16px;
	}
	h2 {
		font-size: 15px;
		letter-spacing: 0.08em;
		color: var(--muted);
		margin: 0 0 12px;
	}
	.save {
		font-size: 13px;
		color: var(--muted);
	}
	.save.error {
		color: #ff8a7a;
	}
	.slots {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 14px;
	}
	.slot {
		position: relative;
		background: rgba(20, 24, 28, 0.9);
		border: 1px dashed #39414a;
		border-radius: 6px;
		padding: 12px 14px;
		display: flex;
		gap: 12px;
		align-items: center;
		min-height: 80px;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
	}
	.slot.filled {
		cursor: grab;
	}
	.slot.filled:hover {
		background: rgba(28, 33, 38, 0.95);
	}
	.slot.filled {
		border: 1px solid var(--rank);
	}
	.slot.dragging {
		z-index: 5;
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.6);
		opacity: 0.95;
	}
	.slot.target {
		outline: 2px dashed var(--accent);
		outline-offset: 3px;
	}
	.handle {
		background: none;
		border: 0;
		color: var(--muted);
		font-size: 20px;
		padding: 4px 2px;
	}
	.slot.dragging {
		cursor: grabbing;
	}
	.medal {
		flex: none;
		width: 42px;
		height: 42px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-family: var(--serif);
		font-size: 21px;
		color: #111;
		background: var(--rank);
		opacity: 0.35;
	}
	.slot.filled .medal {
		opacity: 1;
	}
	.slot:nth-child(1) {
		--rank: var(--gold);
	}
	.slot:nth-child(2) {
		--rank: var(--silver);
	}
	.slot:nth-child(3) {
		--rank: var(--bronze);
	}
	.info {
		flex: 1;
		min-width: 0;
	}
	.lbl {
		font-size: 12px;
		color: var(--muted);
	}
	.name {
		font-weight: 700;
		font-size: 16px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.name.empty {
		color: #5e6770;
		font-weight: 500;
	}
	.x {
		background: none;
		border: 1px solid #39414a;
		color: #cfd4d8;
		border-radius: 4px;
		width: 28px;
		height: 28px;
	}
	.x:hover {
		border-color: var(--accent);
		color: var(--accent);
	}

	/* inputs (add-game modal) */
	.search,
	select {
		background: #0e1114;
		border: 1px solid #39414a;
		color: var(--text);
		padding: 10px 12px;
		border-radius: 4px;
		font: inherit;
	}
	.search {
		width: 260px;
	}

	/* grid */
	.grid {
		margin-top: 40px;
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 28px 22px;
	}
	.card {
		display: flex;
		flex-direction: column;
		cursor: pointer;
		border-radius: 3px;
		user-select: none;
		-webkit-user-select: none;
	}
	.card:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 4px;
	}
	.card.blocked {
		cursor: not-allowed;
	}
	.card.blocked .cover {
		opacity: 0.55;
	}
	.cover {
		position: relative;
		aspect-ratio: 3/4  /* IGDB covers are 3:4 portraits */;
		border-radius: 3px 3px 0 0;
		overflow: hidden;
		background: #222;
	}
	.card.picked .cover {
		outline: 3px solid var(--rank);
		outline-offset: -3px;
	}
	.badge {
		position: absolute;
		top: 10px;
		left: 10px;
		width: 42px;
		height: 42px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		font-family: var(--serif);
		font-size: 21px;
		color: #111;
		background: var(--rank);
		box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5);
	}
	.added {
		position: absolute;
		top: 10px;
		right: 10px;
		background: rgba(0, 0, 0, 0.7);
		font-size: 11px;
		font-weight: 700;
		padding: 4px 8px;
		border-radius: 3px;
	}
	.pick {
		text-align: center;
		background: var(--panel-2);
		color: var(--text);
		padding: 13px 10px;
		font-weight: 700;
		font-size: 15px;
		border-radius: 0 0 3px 3px;
	}
	.card:not(.blocked):not(.picked):hover .pick {
		background: #2a3138;
	}
	.card.picked .pick {
		background: var(--rank);
		color: #111;
	}
	.card.blocked .pick {
		color: #5e6770;
	}
	.card h3 {
		margin: 14px 0 4px;
		font-size: 18px;
		font-weight: 700;
		line-height: 1.25;
	}
	.dev {
		color: var(--muted);
		font-size: 14px;
	}
	.meta {
		margin-top: 10px;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.plat {
		font-size: 11px;
		font-weight: 700;
		padding: 3px 7px;
		border-radius: 3px;
		background: #1f252b;
		color: #c8ced4;
		border: 1px solid #2d343b;
	}
	.date {
		font-size: 13px;
		color: #c9c4ba;
		margin-top: 8px;
	}
	.addcard {
		border: 1px dashed #3b434b;
		border-radius: 3px;
		min-height: 280px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 8px;
		color: var(--muted);
		background: transparent;
		font-weight: 700;
		font-size: 15px;
	}
	.addcard span {
		font-size: 44px;
		font-weight: 300;
		color: var(--accent);
		line-height: 1;
	}
	.addcard:hover {
		border-color: var(--accent);
		color: var(--text);
	}

	.bottomnav {
		position: sticky;
		bottom: max(20px, env(safe-area-inset-bottom));
		z-index: 15;
		margin-top: 56px;
		display: flex;
		justify-content: space-between;
		gap: 12px;
		pointer-events: none; /* only the buttons catch clicks */
	}
	.bottomnav > * {
		pointer-events: auto;
	}
	.bottomnav .btn {
		box-shadow:
			0 10px 30px rgba(0, 0, 0, 0.6),
			0 0 0 1px rgba(0, 0, 0, 0.3);
	}
	.bottomnav .btn-ghost {
		background: rgba(14, 17, 20, 0.92);
		backdrop-filter: blur(6px);
	}

	/* modals */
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
		width: min(480px, 100%);
		padding: 28px;
		max-height: 90vh;
		display: flex;
		flex-direction: column;
	}
	.modal.wide {
		width: min(820px, 100%);
	}
	.modal h3 {
		font-size: 26px;
		margin: 0 0 6px;
	}
	#add-title {
		margin-bottom: 16px;
	}
	.addtools {
		display: flex;
		gap: 10px;
		margin-bottom: 12px;
	}
	.addtools .search {
		flex: 1;
	}
	.catalog {
		list-style: none;
		margin: 0;
		padding: 0;
		overflow-y: auto;
		border: 1px solid var(--line);
		border-radius: 4px;
		min-height: 200px;
	}
	.catalog li {
		border-bottom: 1px solid #1d2227;
	}
	.catalog label {
		display: grid;
		grid-template-columns: auto 1fr auto auto;
		gap: 4px 12px;
		align-items: center;
		padding: 10px 14px;
		cursor: pointer;
	}
	.catalog li:hover:not(.dis) {
		background: var(--panel-2);
	}
	.catalog li.dis {
		opacity: 0.45;
	}
	.catalog li.dis label {
		cursor: default;
	}
	.cname {
		font-weight: 600;
	}
	.cdev,
	.cplat,
	.cdate {
		color: var(--muted);
		font-size: 13px;
	}
	.cdev {
		grid-column: 2;
	}
	.inlist {
		font-size: 11px;
		font-weight: 700;
		background: #2a3036;
		padding: 3px 7px;
		border-radius: 3px;
		grid-row: 1;
		grid-column: 4;
	}
	.none {
		padding: 20px;
		color: var(--muted);
		text-align: center;
	}
	.linkbtn {
		background: none;
		border: 0;
		color: var(--accent);
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
	}
	.acts {
		display: flex;
		gap: 10px;
		justify-content: flex-end;
		margin-top: 18px;
	}
	.err {
		color: #ff8a7a;
		font-size: 14px;
		margin-top: 10px;
	}

	@media (max-width: 1400px) {
		.grid {
			grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		}
	}

	@media (max-width: 900px) {
		.bar-row {
			padding: 8px 14px;
			grid-template-columns: auto 1fr auto;
			gap: 8px;
		}
		.pn {
			justify-self: center;
		}
		.label {
			display: none;
		}
		.pn {
			gap: 2px;
		}
		.navbtn {
			padding: 6px 6px;
			font-size: 13px;
		}
		.segments {
			padding: 0 14px 8px;
		}
		.chips {
			padding: 2px 14px 10px;
		}
		main {
			padding: 28px 16px 48px;
		}
		.slots {
			grid-template-columns: minmax(0, 1fr);
		}
		.donelbl {
			display: none;
		}
		.right {
			gap: 8px;
		}
		.uname {
			display: none;
		}
		.sendbtn {
			padding: 7px 10px;
		}
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 22px 12px;
		}
		.search {
			width: 100%;
		}
		.bottomnav {
			bottom: max(12px, env(safe-area-inset-bottom));
			gap: 8px;
		}
		.bottomnav .btn-ghost {
			flex: none;
			padding: 14px 18px;
		}
		.bottomnav .pname {
			display: none;
		}
		.bottomnav .btn-accent {
			flex: 1;
		}
	}
</style>
