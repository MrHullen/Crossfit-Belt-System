// ─── Belt Levels ────────────────────────────────────────────────────────────
// Ordered from lowest to highest. 'None' means no belt was earned.
export enum BeltLevel {
	None = 'None',
	White = 'White',
	Yellow = 'Yellow',
	Blue = 'Blue',
	Red = 'Red',
	Black = 'Black'
}

// Numeric rank for comparison / sorting / median logic
export const BELT_RANK: Record<BeltLevel, number> = {
	[BeltLevel.None]: 0,
	[BeltLevel.White]: 1,
	[BeltLevel.Yellow]: 2,
	[BeltLevel.Blue]: 3,
	[BeltLevel.Red]: 4,
	[BeltLevel.Black]: 5
};

// Points awarded per belt level when earned on a workout
export const BELT_POINTS: Record<BeltLevel, number> = {
	[BeltLevel.None]: 0,
	[BeltLevel.White]: 1,
	[BeltLevel.Yellow]: 2,
	[BeltLevel.Blue]: 3,
	[BeltLevel.Red]: 4,
	[BeltLevel.Black]: 5
};

// ─── Scale Type ─────────────────────────────────────────────────────────────
export enum ScaleType {
	Rx = 'Rx',
	Scaled = 'Scaled'
}

// ─── Gender ─────────────────────────────────────────────────────────────────
export enum Gender {
	Male = 'Male',
	Female = 'Female'
}

// ─── WOD Identifiers ────────────────────────────────────────────────────────
export enum WodName {
	TurkishGetUp = 'Turkish Get Up',
	Open11_1 = 'Open 11.1',
	Open24_1 = 'Open 24.1',
	FightGoneBad = 'Fight Gone Bad',
	Helen = 'Helen',
	Weightlifting = 'Weightlifting',
	CrossFitTotal = 'CrossFit Total',
	Amanda = 'Amanda',
	Murph = 'Murph'
}

// ─── Overall Belt Tier Thresholds ───────────────────────────────────────────
export interface PointsTier {
	belt: BeltLevel;
	minPoints: number;
	maxPoints: number;
}

export const OVERALL_TIERS: PointsTier[] = [
	{ belt: BeltLevel.White, minPoints: 1, maxPoints: 10 },
	{ belt: BeltLevel.Yellow, minPoints: 11, maxPoints: 17 },
	{ belt: BeltLevel.Blue, minPoints: 18, maxPoints: 26 },
	{ belt: BeltLevel.Red, minPoints: 27, maxPoints: 31 },
	{ belt: BeltLevel.Black, minPoints: 32, maxPoints: 35 }
];

// ─── Score Input ────────────────────────────────────────────────────────────
// A flexible input shape that covers every WOD's needs.
export interface ScoreInput {
	wodName: WodName;
	gender: Gender;
	scale: ScaleType;

	// Weight-based WODs (TGU, Weightlifting)
	weightKg?: number;

	// For TGU: was it performed one-arm?
	oneArm?: boolean;

	// Bodyweight (needed for TGU Black, CF Total)
	bodyweightKg?: number;

	// Rounds (Open 11.1)
	rounds?: number;

	// Time in seconds (Open 24.1, Helen, Amanda, Murph)
	timeSeconds?: number;

	// Reps (Open 24.1 Blue tier, Fight Gone Bad)
	reps?: number;

	// Fight Gone Bad: which attempt number (1st, 2nd, 3rd)?
	attemptNumber?: number;

	// Weightlifting: separate snatch + C&J totals
	snatchKg?: number;
	cleanAndJerkKg?: number;

	// CrossFit Total: individual lift 1RMs
	backSquatKg?: number;
	pressKg?: number;
	deadliftKg?: number;

	// Murph: did the athlete attend? (grants 1 base point)
	attended?: boolean;
}

// ─── Score Result ───────────────────────────────────────────────────────────
export interface ScoreResult {
	wodName: WodName;
	beltEarned: BeltLevel;
	pointsAwarded: number;
}
