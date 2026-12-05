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
	<div class="card">
		<div class="kicker">RPG Stone · GOTY 2026</div>
		<h1>เข้าสู่ระบบเพื่อโหวต</h1>
		<p>โหวตเกมแห่งปีของชาว RPG Stone เลือก 3 อันดับในแต่ละหมวด หนึ่งบัญชีโหวตได้หนึ่งครั้ง</p>

		{#if errorText}<div class="err">{errorText}</div>{/if}

		{#if data.discord}
			<a class="btn discord" href="/auth/discord?next={encodeURIComponent(data.next)}">
				<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"
					><path
						fill="currentColor"
						d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.4 18.4 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.9 19.9 0 0 0 6 3l1.3-2.1a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12.2 0l.5.4c-.6.4-1.3.7-2 1l1.3 2.1a19.8 19.8 0 0 0 6-3c.5-5.1-.9-9.6-3.6-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4S6.8 10.5 8 10.5s2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"
					/></svg
				>
				เข้าสู่ระบบด้วย Discord
			</a>
			<div class="note">เราขอแค่ชื่อและรูปโปรไฟล์ Discord ของคุณ ไม่เห็นรหัสผ่าน</div>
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
	</div>
</main>

<style>
	main {
		min-height: 100vh;
		display: grid;
		place-items: center;
		padding: 24px;
	}
	.card {
		width: min(480px, 100%);
		background: rgba(20, 24, 28, 0.9);
		border: 1px solid var(--line);
		border-radius: 8px;
		padding: 36px;
	}
	.kicker {
		color: var(--accent);
		font-weight: 700;
		letter-spacing: 0.12em;
		font-size: 13px;
	}
	h1 {
		margin: 8px 0 12px;
		font-size: 34px;
	}
	p {
		color: #d8d5ce;
		line-height: 1.6;
		margin: 0 0 24px;
	}
	.discord {
		width: 100%;
		background: #5865f2;
		color: #fff;
	}
	.discord:hover {
		background: #4752c4;
	}
	.note {
		margin-top: 10px;
		font-size: 13px;
		color: var(--muted);
		text-align: center;
	}
	.err {
		color: #ff8a7a;
		margin: 0 0 16px;
		font-size: 14px;
	}
	.dev {
		margin-top: 28px;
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
</style>
