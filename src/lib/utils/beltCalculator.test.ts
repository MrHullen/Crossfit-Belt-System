import { describe, it, expect } from 'vitest';
import {
	calculateScore,
	calculateOverallBelt,
	cfTotalCombinedBelt,
	parseTime
} from './beltCalculator';
import {
	BeltLevel,
	Gender,
	ScaleType,
	WodName,
	BELT_POINTS
} from '$lib/types/belts';

// ─── Helper ─────────────────────────────────────────────────────────────────

function mins(m: number, s = 0): number {
	return m * 60 + s;
}

// ─── parseTime ──────────────────────────────────────────────────────────────

describe('parseTime', () => {
	it('passes through numbers', () => {
		expect(parseTime(600)).toBe(600);
	});
	it('parses MM:SS strings', () => {
		expect(parseTime('12:30')).toBe(750);
	});
});

// ─── WOD 1: Turkish Get Up ─────────────────────────────────────────────────

describe('WOD 1: Turkish Get Up', () => {
	const base = { wodName: WodName.TurkishGetUp, scale: ScaleType.Rx };

	it('Black — 50% BW one arm (Male)', () => {
		const result = calculateScore({
			...base,
			gender: Gender.Male,
			weightKg: 45,
			bodyweightKg: 80,
			oneArm: true
		});
		expect(result.beltEarned).toBe(BeltLevel.Black);
		expect(result.pointsAwarded).toBe(5);
	});

	it('Red — Male 28kg', () => {
		const result = calculateScore({
			...base,
			gender: Gender.Male,
			weightKg: 28
		});
		expect(result.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Female 15kg', () => {
		const result = calculateScore({
			...base,
			gender: Gender.Female,
			weightKg: 15
		});
		expect(result.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Male 16kg', () => {
		const result = calculateScore({
			...base,
			gender: Gender.Male,
			weightKg: 16
		});
		expect(result.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Female 5kg', () => {
		const result = calculateScore({
			...base,
			gender: Gender.Female,
			weightKg: 5
		});
		expect(result.beltEarned).toBe(BeltLevel.White);
	});

	it('None — Male 5kg (below threshold)', () => {
		const result = calculateScore({
			...base,
			gender: Gender.Male,
			weightKg: 5
		});
		expect(result.beltEarned).toBe(BeltLevel.None);
	});
});

// ─── WOD 2: Open 11.1 ──────────────────────────────────────────────────────

describe('WOD 2: Open 11.1', () => {
	const base = { wodName: WodName.Open11_1, gender: Gender.Male };

	it('Black — Rx 6 rounds', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, rounds: 6 });
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Rx 5 rounds', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, rounds: 5 });
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Scaled 5 rounds', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Scaled, rounds: 5 });
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Scaled 4 rounds', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Scaled, rounds: 4 });
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Scaled 3 rounds', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Scaled, rounds: 3 });
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('None — Rx 3 rounds', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, rounds: 3 });
		expect(r.beltEarned).toBe(BeltLevel.None);
	});
});

// ─── WOD 3: Open 24.1 ──────────────────────────────────────────────────────

describe('WOD 3: Open 24.1', () => {
	const base = { wodName: WodName.Open24_1, gender: Gender.Female };

	it('Black — Rx under 11 min', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, timeSeconds: mins(10, 30) });
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Rx under 13 min', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, timeSeconds: mins(12, 0) });
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Rx 144+ reps (no finish)', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, reps: 150 });
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Scaled under 15 min', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Scaled, timeSeconds: mins(14, 0) });
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Scaled over 15 min', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Scaled, timeSeconds: mins(16, 0) });
		expect(r.beltEarned).toBe(BeltLevel.White);
	});
});

// ─── WOD 4: Fight Gone Bad ─────────────────────────────────────────────────

describe('WOD 4: Fight Gone Bad', () => {
	const base = { wodName: WodName.FightGoneBad, gender: Gender.Male };

	it('Black — Rx 335+ reps', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, reps: 340 });
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Rx 285-334 reps', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, reps: 300 });
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Rx 225-284 reps', () => {
		const r = calculateScore({ ...base, scale: ScaleType.Rx, reps: 250 });
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Scaled 250+ reps, 2nd attempt', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Scaled,
			reps: 260,
			attemptNumber: 2
		});
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Scaled 200+ reps, 1st attempt', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Scaled,
			reps: 210,
			attemptNumber: 1
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('None — Scaled 150 reps, 1st attempt', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Scaled,
			reps: 150,
			attemptNumber: 1
		});
		expect(r.beltEarned).toBe(BeltLevel.None);
	});

	it('Yellow — Scaled upgrade rule (Male > 300 reps)', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Scaled,
			reps: 310,
			attemptNumber: 3
		});
		// Still Yellow for this Scaled attempt, but athlete should move to Rx
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});
});

// ─── WOD 5: Helen ───────────────────────────────────────────────────────────

describe('WOD 5: Helen', () => {
	it('Black — Male Rx under 11 min', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Male,
			scale: ScaleType.Rx,
			timeSeconds: mins(10, 30)
		});
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Black — Female Rx under 12 min', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Female,
			scale: ScaleType.Rx,
			timeSeconds: mins(11, 30)
		});
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Male Rx under 12 min', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Male,
			scale: ScaleType.Rx,
			timeSeconds: mins(11, 30)
		});
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Rx under 20 min', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Male,
			scale: ScaleType.Rx,
			timeSeconds: mins(15, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Scaled under 20 min', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(18, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Scaled 25 min', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(25, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});
});

// ─── WOD 6: Weightlifting ───────────────────────────────────────────────────

describe('WOD 6: Weightlifting', () => {
	const base = { wodName: WodName.Weightlifting, scale: ScaleType.Rx };

	it('Black — Female snatch 60, CJ 75', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Female,
			snatchKg: 60,
			cleanAndJerkKg: 75
		});
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Male snatch 70, CJ 85', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			snatchKg: 70,
			cleanAndJerkKg: 85
		});
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Female snatch 40, CJ 50', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Female,
			snatchKg: 40,
			cleanAndJerkKg: 50
		});
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Male snatch 40, CJ 50', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			snatchKg: 40,
			cleanAndJerkKg: 50
		});
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Female snatch 15, CJ 25', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Female,
			snatchKg: 15,
			cleanAndJerkKg: 25
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('None — Male snatch 10, CJ 10', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			snatchKg: 10,
			cleanAndJerkKg: 10
		});
		expect(r.beltEarned).toBe(BeltLevel.None);
	});
});

// ─── WOD 7: CrossFit Total ─────────────────────────────────────────────────

describe('WOD 7: CrossFit Total', () => {
	const base = { wodName: WodName.CrossFitTotal, scale: ScaleType.Rx };

	it('Black — Male all lifts at Black BW multipliers', () => {
		// 80kg male: BSQ 148 (1.85x), Press 68 (0.85x), DL 160 (2.0x)
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			bodyweightKg: 80,
			backSquatKg: 148,
			pressKg: 68,
			deadliftKg: 160
		});
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Majority rule — 2 Blue + 1 Red = Blue', () => {
		// 80kg male: BSQ 112 (1.4x=Red), Press 44 (0.55x=Blue), DL 120 (1.5x=Blue)
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			bodyweightKg: 80,
			backSquatKg: 112,
			pressKg: 44,
			deadliftKg: 120
		});
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Median rule — Black + Yellow + Red = Red', () => {
		// 80kg male: BSQ 128 (1.6x=Black), Press 36 (0.45x=Yellow), DL 128 (1.6x=Red)
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			bodyweightKg: 80,
			backSquatKg: 128,
			pressKg: 36,
			deadliftKg: 128
		});
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('White — Female low BW multipliers', () => {
		// 60kg female: BSQ 30 (0.5x=White), Press 15 (0.25x=White), DL 51 (0.85x=White)
		const r = calculateScore({
			...base,
			gender: Gender.Female,
			bodyweightKg: 60,
			backSquatKg: 30,
			pressKg: 15,
			deadliftKg: 51
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('throws on missing bodyweight', () => {
		expect(() =>
			calculateScore({
				...base,
				gender: Gender.Male,
				backSquatKg: 100,
				pressKg: 50,
				deadliftKg: 150
			})
		).toThrow('bodyweightKg');
	});
});

// ─── cfTotalCombinedBelt (unit) ─────────────────────────────────────────────

describe('cfTotalCombinedBelt', () => {
	it('majority: 2 same belts wins', () => {
		expect(cfTotalCombinedBelt(BeltLevel.Blue, BeltLevel.Blue, BeltLevel.Red)).toBe(
			BeltLevel.Blue
		);
	});

	it('all same', () => {
		expect(cfTotalCombinedBelt(BeltLevel.Red, BeltLevel.Red, BeltLevel.Red)).toBe(BeltLevel.Red);
	});

	it('all different → median', () => {
		expect(cfTotalCombinedBelt(BeltLevel.Black, BeltLevel.White, BeltLevel.Blue)).toBe(
			BeltLevel.Blue
		);
	});

	it('all different → median (Yellow middle)', () => {
		expect(cfTotalCombinedBelt(BeltLevel.Red, BeltLevel.Yellow, BeltLevel.White)).toBe(
			BeltLevel.Yellow
		);
	});
});

// ─── Milestone 1: Amanda ────────────────────────────────────────────────────

describe('Milestone: Amanda', () => {
	const base = { wodName: WodName.Amanda };

	it('Black — Male Rx under 10 min', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			scale: ScaleType.Rx,
			timeSeconds: mins(9, 30)
		});
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Female Rx under 13 min', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Female,
			scale: ScaleType.Rx,
			timeSeconds: mins(12, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('Blue — Male Scaled under 9 min', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(8, 30)
		});
		expect(r.beltEarned).toBe(BeltLevel.Blue);
	});

	it('Yellow — Scaled under 15 min', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(12, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('White — Scaled over 15 min', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(18, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('None — no time', () => {
		const r = calculateScore({
			...base,
			gender: Gender.Male,
			scale: ScaleType.Rx
		});
		expect(r.beltEarned).toBe(BeltLevel.None);
	});
});

// ─── Milestone 2: Murph ────────────────────────────────────────────────────

describe('Milestone: Murph', () => {
	const base = { wodName: WodName.Murph, gender: Gender.Male };

	it('Black — Rx under 60 min', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Rx,
			timeSeconds: mins(55, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.Black);
	});

	it('Red — Scaled under 60 min', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Scaled,
			timeSeconds: mins(50, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.Red);
	});

	it('White — Scaled over 60 min', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Scaled,
			timeSeconds: mins(65, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('White — Rx over 60 min', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Rx,
			timeSeconds: mins(70, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('White — attended only (no time)', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Rx,
			attended: true
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
		expect(r.pointsAwarded).toBe(1);
	});

	it('None — did not attend, no time', () => {
		const r = calculateScore({
			...base,
			scale: ScaleType.Rx
		});
		expect(r.beltEarned).toBe(BeltLevel.None);
	});
});

// ─── Overall Belt Tier ──────────────────────────────────────────────────────

describe('calculateOverallBelt', () => {
	it('returns None for 0 points', () => {
		expect(calculateOverallBelt(0)).toBe(BeltLevel.None);
	});

	it('White: 1 point', () => {
		expect(calculateOverallBelt(1)).toBe(BeltLevel.White);
	});

	it('White: 10 points', () => {
		expect(calculateOverallBelt(10)).toBe(BeltLevel.White);
	});

	it('Yellow: 11 points', () => {
		expect(calculateOverallBelt(11)).toBe(BeltLevel.Yellow);
	});

	it('Yellow: 17 points', () => {
		expect(calculateOverallBelt(17)).toBe(BeltLevel.Yellow);
	});

	it('Blue: 18 points', () => {
		expect(calculateOverallBelt(18)).toBe(BeltLevel.Blue);
	});

	it('Blue: 26 points', () => {
		expect(calculateOverallBelt(26)).toBe(BeltLevel.Blue);
	});

	it('Red: 27 points', () => {
		expect(calculateOverallBelt(27)).toBe(BeltLevel.Red);
	});

	it('Red: 31 points', () => {
		expect(calculateOverallBelt(31)).toBe(BeltLevel.Red);
	});

	it('Black: 32 points', () => {
		expect(calculateOverallBelt(32)).toBe(BeltLevel.Black);
	});

	it('Black: 35 points (max)', () => {
		expect(calculateOverallBelt(35)).toBe(BeltLevel.Black);
	});

	it('Black: over 35 still returns Black', () => {
		expect(calculateOverallBelt(40)).toBe(BeltLevel.Black);
	});

	it('None for negative', () => {
		expect(calculateOverallBelt(-5)).toBe(BeltLevel.None);
	});
});

// ─── Points sanity check ───────────────────────────────────────────────────

describe('BELT_POINTS mapping', () => {
	it('None = 0', () => expect(BELT_POINTS[BeltLevel.None]).toBe(0));
	it('White = 1', () => expect(BELT_POINTS[BeltLevel.White]).toBe(1));
	it('Yellow = 2', () => expect(BELT_POINTS[BeltLevel.Yellow]).toBe(2));
	it('Blue = 3', () => expect(BELT_POINTS[BeltLevel.Blue]).toBe(3));
	it('Red = 4', () => expect(BELT_POINTS[BeltLevel.Red]).toBe(4));
	it('Black = 5', () => expect(BELT_POINTS[BeltLevel.Black]).toBe(5));
});

// ─── Boundary: exact threshold values ───────────────────────────────────────

describe('Boundary: exact threshold values', () => {
	it('Helen — Scaled exactly 20 min gets White (not Yellow)', () => {
		const r = calculateScore({
			wodName: WodName.Helen,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(20, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('Open 24.1 — Scaled exactly 15 min gets White (not Yellow)', () => {
		const r = calculateScore({
			wodName: WodName.Open24_1,
			gender: Gender.Female,
			scale: ScaleType.Scaled,
			timeSeconds: mins(15, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('Amanda — Scaled exactly 15 min gets White (not Yellow)', () => {
		const r = calculateScore({
			wodName: WodName.Amanda,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			timeSeconds: mins(15, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('Murph — Rx exactly 60 min gets White (not Black)', () => {
		const r = calculateScore({
			wodName: WodName.Murph,
			gender: Gender.Male,
			scale: ScaleType.Rx,
			timeSeconds: mins(60, 0)
		});
		expect(r.beltEarned).toBe(BeltLevel.White);
	});

	it('Open 11.1 — Scaled exactly 4 rounds gets Yellow', () => {
		const r = calculateScore({
			wodName: WodName.Open11_1,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			rounds: 4
		});
		expect(r.beltEarned).toBe(BeltLevel.Yellow);
	});

	it('Open 11.1 — Scaled 0 rounds gets None', () => {
		const r = calculateScore({
			wodName: WodName.Open11_1,
			gender: Gender.Male,
			scale: ScaleType.Scaled,
			rounds: 0
		});
		expect(r.beltEarned).toBe(BeltLevel.None);
	});
});

// ─── Error handling ─────────────────────────────────────────────────────────

describe('Error handling', () => {
	it('throws on unknown WOD', () => {
		expect(() =>
			calculateScore({
				wodName: 'Fran' as WodName,
				gender: Gender.Male,
				scale: ScaleType.Rx
			})
		).toThrow('Unknown WOD');
	});

	it('throws on missing weightKg for TGU', () => {
		expect(() =>
			calculateScore({
				wodName: WodName.TurkishGetUp,
				gender: Gender.Male,
				scale: ScaleType.Rx
			})
		).toThrow('weightKg');
	});

	it('throws on missing rounds for Open 11.1', () => {
		expect(() =>
			calculateScore({
				wodName: WodName.Open11_1,
				gender: Gender.Male,
				scale: ScaleType.Rx
			})
		).toThrow('rounds');
	});
});
