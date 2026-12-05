// Draws the censored ballot ("Share my picks") as a PNG. Uses only what the server sent to the
// Already voted page: the one revealed name per category; other picks are black bars.

export type ShareCategory = { name: string; slots: { rank: number; name: string | null }[] };

const W = 1500;
const PAD = 56;
const GAP = 28;
const COLS = 3;
const COL_W = (W - PAD * 2 - GAP * (COLS - 1)) / COLS;
const ROW_H = 40;
const HEAD_H = 34;
const CARD_PAD = 18;
const RANK_COLORS = ['#f2c14e', '#c9d1d9', '#d08a52'];
const SANS = "'Anuphan', system-ui, sans-serif";
const SERIF = "'DM Serif Display', Georgia, serif";

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
	if (ctx.measureText(text).width <= max) return text;
	let s = text;
	while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1);
	return s + '…';
}

export async function drawShareImage(username: string, categories: ShareCategory[]): Promise<Blob> {
	await Promise.all([
		document.fonts.load(`600 20px ${SANS}`, 'กขabc'),
		document.fonts.load(`400 20px ${SANS}`, 'กขabc'),
		document.fonts.load(`64px ${SERIF}`, 'GOTY')
	]).catch(() => {});

	const cats = categories.filter((c) => c.slots.length > 0);
	const cardH = (c: ShareCategory) => CARD_PAD * 2 + HEAD_H + c.slots.length * ROW_H;

	// Lay cards out in columns, each card going into the shortest column.
	const colY = Array(COLS).fill(0);
	const placed = cats.map((c) => {
		const col = colY.indexOf(Math.min(...colY));
		const y = colY[col];
		colY[col] += cardH(c) + GAP;
		return { c, col, y };
	});
	const TOP = 210;
	const H = TOP + Math.max(0, ...colY) - (cats.length ? GAP : 0) + PAD + 40;

	const dpr = 2;
	const canvas = document.createElement('canvas');
	canvas.width = W * dpr;
	canvas.height = H * dpr;
	const ctx = canvas.getContext('2d')!;
	ctx.scale(dpr, dpr);

	// background
	ctx.fillStyle = '#07090b';
	ctx.fillRect(0, 0, W, H);
	const glow = ctx.createRadialGradient(W * 0.2, -40, 0, W * 0.2, -40, 700);
	glow.addColorStop(0, '#2a1a10');
	glow.addColorStop(1, 'rgba(7,9,11,0)');
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, W, H);

	// header
	ctx.textBaseline = 'alphabetic';
	ctx.fillStyle = '#f2a66a';
	ctx.font = `600 20px ${SANS}`;
	ctx.fillText('RPG STONE · GOTY 2026', PAD, 78);
	ctx.fillStyle = '#f3f1ec';
	ctx.font = `56px ${SERIF}`;
	ctx.fillText(fit(ctx, `โหวตของ ${username}`, W - PAD * 2), PAD, 146);
	ctx.fillStyle = '#9aa3ab';
	ctx.font = `400 20px ${SANS}`;
	ctx.fillText(
		cats.length ? `${cats.length} หมวด · เปิดเผย 1 เกมต่อหมวด` : 'ไม่ได้เลือกเกมในหมวดใดเลย',
		PAD,
		182
	);

	// cards
	for (const { c, col, y: y0 } of placed) {
		const x = PAD + col * (COL_W + GAP);
		const y = TOP + y0;
		ctx.fillStyle = '#14181c';
		ctx.strokeStyle = '#2a3036';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.roundRect(x, y, COL_W, cardH(c), 12);
		ctx.fill();
		ctx.stroke();

		ctx.fillStyle = '#f3f1ec';
		ctx.font = `600 21px ${SANS}`;
		ctx.fillText(fit(ctx, c.name, COL_W - CARD_PAD * 2), x + CARD_PAD, y + CARD_PAD + 24);

		c.slots.forEach((s, i) => {
			const ry = y + CARD_PAD + HEAD_H + i * ROW_H;
			const cy = ry + ROW_H / 2;
			ctx.fillStyle = RANK_COLORS[s.rank - 1];
			ctx.beginPath();
			ctx.arc(x + CARD_PAD + 13, cy, 13, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = '#1a1006';
			ctx.font = `700 15px ${SANS}`;
			ctx.textAlign = 'center';
			ctx.fillText(String(s.rank), x + CARD_PAD + 13, cy + 5);
			ctx.textAlign = 'left';

			const tx = x + CARD_PAD + 40;
			const tw = COL_W - CARD_PAD * 2 - 40;
			if (s.name) {
				ctx.fillStyle = '#f3f1ec';
				ctx.font = `500 19px ${SANS}`;
				ctx.fillText(fit(ctx, s.name, tw), tx, cy + 7);
			} else {
				ctx.fillStyle = '#000';
				ctx.strokeStyle = '#2a3036';
				ctx.beginPath();
				ctx.roundRect(tx, cy - 12, Math.min(tw, 260), 24, 4);
				ctx.fill();
				ctx.stroke();
			}
		});
	}

	ctx.fillStyle = '#5c656d';
	ctx.font = `400 16px ${SANS}`;
	ctx.fillText(location.host, PAD, H - PAD + 10);

	return new Promise((resolve, reject) =>
		canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png')
	);
}
