/**
 * All ballot categories (23 from The Game Awards 2026 + Best Mobile Ongoing Game + Most Disappointing Game), in page order.
 * `nominees` = key in seed-data.json; null = no recommended games (voters use "เพิ่มเกม").
 * Names, descriptions and order are synced into the DB on every start, so edit them here.
 */
export type CategoryDef = { slug: string; name: string; description: string; nominees: string | null };

export const CATEGORIES: CategoryDef[] = [
	// Genres
	{
		slug: 'action-game',
		name: 'Best Action Game',
		nominees: 'Best Action Game',
		description: 'เกมแอ็กชันที่ดีที่สุด ต่อสู้มันส์ ระบบแน่น และเล่นแล้ววางไม่ลง'
	},
	{
		slug: 'action-adventure-game',
		name: 'Best Action / Adventure Game',
		nominees: 'Best Action / Adventure Game',
		description: 'เกมแอ็กชันผจญภัยที่ดีที่สุด ผสมการต่อสู้ การสำรวจ และเนื้อเรื่องได้อย่างลงตัว'
	},
	{
		slug: 'role-playing-game',
		name: 'Best Role Playing Game',
		nominees: 'Best Role Playing Game',
		description: 'เกม RPG ที่ดีที่สุดของปี ทั้งการเติบโตของตัวละคร ระบบ และโลกที่น่าออกผจญภัย'
	},
	{
		slug: 'fighting-game',
		name: 'Best Fighting Game',
		nominees: 'Best Fighting Game',
		description: 'เกมต่อสู้ที่ดีที่สุดของปี ทั้งระบบการต่อสู้ ตัวละคร และความสนุกในการแข่งขัน'
	},
	{
		slug: 'family-game',
		name: 'Best Family Game',
		nominees: 'Best Family Game',
		description: 'เกมที่เล่นได้ทุกวัย สนุกเมื่อเล่นด้วยกันทั้งครอบครัว'
	},
	{
		slug: 'sim-strategy-game',
		name: 'Best Sim / Strategy Game',
		nominees: 'Best Sim / Strategy Game',
		description: 'เกมจำลองหรือเกมวางแผนที่ดีที่สุด ระบบลึก ใช้ความคิด และเล่นได้ไม่รู้เบื่อ'
	},
	{
		slug: 'sports-racing-game',
		name: 'Best Sports / Racing Game',
		nominees: 'Best Sports / Racing Game',
		description: 'เกมกีฬาหรือเกมแข่งรถที่ดีที่สุดของปี'
	},
	{
		slug: 'multiplayer-game',
		name: 'Best Multiplayer Game',
		nominees: 'Best Multiplayer Game',
		description: 'เกมที่เล่นกับคนอื่นสนุกที่สุด ไม่ว่าจะร่วมมือหรือแข่งขัน ออนไลน์หรือนั่งเล่นด้วยกัน'
	},
	// Indie
	{
		slug: 'independent-game',
		name: 'Best Independent Game',
		nominees: 'Best Independent Game',
		description: 'เกมอินดี้ที่ดีที่สุดของปี สร้างโดยทีมอิสระนอกค่ายใหญ่'
	},
	{
		slug: 'debut-indie-game',
		name: 'Best Debut Indie Game',
		nominees: 'Best Debut Indie Game',
		description: 'เกมอินดี้เกมแรกของสตูดิโอที่ทำได้ดีที่สุด'
	},
	// Platform & live games
	{
		slug: 'mobile-game',
		name: 'Best Mobile Game',
		nominees: 'Best Mobile Game',
		description: 'เกมบนมือถือ (iOS / Android) ที่ดีที่สุดของปี'
	},
	{
		slug: 'mobile-ongoing-game',
		name: 'Best Mobile Ongoing Game',
		nominees: null,
		description:
			'เกมมือถือ (iOS / Android) ที่ยังอัปเดตต่อเนื่องและทำได้ดีที่สุดในปีนี้ ด้วยเนื้อหาใหม่ที่ทำให้ผู้เล่นอยากกลับมาเล่น ไม่จำกัดปีที่วางขาย'
	},
	{
		slug: 'vr-ar-game',
		name: 'Best VR / AR Game',
		nominees: 'Best VR / AR Game',
		description: 'เกม VR หรือ AR ที่ให้ประสบการณ์ดีที่สุดของปี'
	},
	{
		slug: 'ongoing-game',
		name: 'Best Ongoing Game',
		nominees: 'Best Ongoing Game',
		description: 'เกมที่ยังอัปเดตต่อเนื่องและทำได้ดีที่สุดในปีนี้ ด้วยเนื้อหาใหม่ที่ทำให้ผู้เล่นอยากกลับมาเล่น ไม่จำกัดปีที่วางขาย'
	},
	{
		slug: 'community-support',
		name: 'Best Community Support',
		nominees: 'Best Community Support',
		description: 'เกมที่ดูแลและรับฟังชุมชนผู้เล่นได้ดีที่สุด ทั้งการสื่อสาร การแก้ปัญหา และการพัฒนาตามเสียงผู้เล่น ไม่จำกัดปีที่วางขาย'
	},
	{
		slug: 'esports-game',
		name: 'Best Esports Game',
		nominees: null,
		description: 'เกมที่มีการแข่งขันอีสปอร์ตยอดเยี่ยมที่สุดในปีนี้ ไม่จำกัดปีที่วางขาย'
	},
	// Craft
	{
		slug: 'game-direction',
		name: 'Best Game Direction',
		nominees: 'Best Game Direction',
		description: 'เกมที่ทุกส่วนถูกกำกับมาอย่างลงตัว ทั้งเกมเพลย์ เนื้อเรื่อง ภาพ และเสียง ทำงานร่วมกันเป็นวิสัยทัศน์เดียว'
	},
	{
		slug: 'narrative',
		name: 'Best Narrative',
		nominees: 'Best Narrative',
		description: 'เกมที่เล่าเรื่องได้ดีที่สุด ทั้งพล็อต ตัวละคร บทพูด และวิธีที่เรื่องราวผูกกับการเล่น'
	},
	{
		slug: 'art-direction',
		name: 'Best Art Direction',
		nominees: 'Best Art Direction',
		description: 'เกมที่มีงานศิลป์และสไตล์ภาพโดดเด่นที่สุด ไม่ว่าจะสมจริงหรือมีเอกลักษณ์เฉพาะตัว'
	},
	{
		slug: 'score-and-music',
		name: 'Best Score and Music',
		nominees: 'Best Score and Music',
		description: 'เกมที่มีดนตรีประกอบและเพลงที่ยอดเยี่ยมที่สุด ฟังแล้วจำได้ และเสริมอารมณ์ของเกม'
	},
	{
		slug: 'audio-design',
		name: 'Best Audio Design',
		nominees: 'Best Audio Design',
		description: 'เกมที่ออกแบบเสียงได้ดีที่สุด ทั้งเสียงประกอบ บรรยากาศ และการมิกซ์ ที่ทำให้โลกในเกมมีชีวิต'
	},
	{
		slug: 'innovation-in-accessibility',
		name: 'Innovation in Accessibility',
		nominees: 'Innovation in Accessibility',
		description: 'เกมที่ออกแบบให้ผู้เล่นทุกคนเข้าถึงได้ดีที่สุด รวมถึงผู้เล่นที่มีข้อจำกัดทางร่างกาย การมองเห็น หรือการได้ยิน'
	},
	{
		slug: 'games-for-impact',
		name: 'Games for Impact',
		nominees: 'Games for Impact',
		description: 'เกมที่ส่งต่อข้อความหรือประเด็นที่มีความหมาย ชวนคิด และสร้างผลกระทบเชิงบวกต่อผู้เล่นและสังคม'
	},
	// End: Most Disappointing, then Game of the Year last
	{
		slug: 'most-disappointing-game',
		name: 'Most Disappointing Game',
		nominees: null,
		description: 'เกมที่ทำให้ผิดหวังที่สุดในปีนี้ เมื่อเทียบกับความคาดหวังหรือสิ่งที่สัญญาไว้'
	},
	{
		slug: 'game-of-the-year',
		name: 'Game of the Year',
		nominees: 'Game of the Year',
		description: 'รางวัลใหญ่ที่สุดของปี มอบให้เกมที่ยอดเยี่ยมที่สุดในทุกด้าน ทั้งเกมเพลย์ เนื้อเรื่อง ภาพ และเสียง'
	}
];
