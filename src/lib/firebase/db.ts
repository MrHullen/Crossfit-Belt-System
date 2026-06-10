/**
 * Firestore database helpers for the CrossFit Belt Ranking System.
 *
 * All functions are async and operate on the shared `db` instance.
 * Keep this file free of any Svelte / DOM imports.
 */

import {
	collection,
	addDoc,
	doc,
	setDoc,
	getDoc,
	getDocs,
	query,
	where,
	orderBy,
	serverTimestamp,
	writeBatch
} from 'firebase/firestore';
import { db } from '$lib/firebase/firebase';
import type { BeltLevel, WodName, ScoreInput } from '$lib/types/belts';
import { Gender, ScaleType, WodName as WodNameEnum } from '$lib/types/belts';
import { calculateScore, calculateOverallBelt, parseTime } from '$lib/utils/beltCalculator';

/** Fallback season ID used when the settings document doesn't exist yet. */
const DEFAULT_SEASON_ID = '2026_season_1';

// ─── Season Management ──────────────────────────────────────────────────────

/**
 * Fetch the current active season ID from the global settings document.
 * Returns the default if the document doesn't exist yet.
 */
export async function getCurrentSeasonId(): Promise<string> {
	const settingsRef = doc(db, 'settings', 'global');
	const snap = await getDoc(settingsRef);
	if (!snap.exists()) return DEFAULT_SEASON_ID;
	return snap.data()?.currentSeasonId ?? DEFAULT_SEASON_ID;
}

/**
 * Start a new season. This performs a Firestore batch write that:
 * 1. Updates the currentSeasonId in settings/global.
 * 2. Resets every athlete's totalPoints to 0 and currentOverallBelt to 'None'.
 *
 * Historical scores remain untouched under their original seasonId.
 *
 * @param newSeasonId - The identifier for the new season (e.g. '2026_season_2').
 * @throws Error if the batch write fails.
 */
export async function startNewSeason(newSeasonId: string): Promise<void> {
	if (!newSeasonId || !newSeasonId.trim()) {
		throw new Error('Season ID cannot be empty.');
	}

	const batch = writeBatch(db);

	// 1. Update global settings
	const settingsRef = doc(db, 'settings', 'global');
	batch.set(settingsRef, {
		currentSeasonId: newSeasonId.trim(),
		lastUpdated: serverTimestamp()
	}, { merge: true });

	// 2. Reset all athlete documents
	const usersRef = collection(db, 'users');
	const q = query(usersRef, where('role', '==', 'athlete'));
	const snapshot = await getDocs(q);

	for (const userDoc of snapshot.docs) {
		batch.update(userDoc.ref, {
			totalPoints: 0,
			currentOverallBelt: 'None',
			lastUpdated: serverTimestamp()
		});
	}

	await batch.commit();
}

// ─── Score Logging ──────────────────────────────────────────────────────────

export interface BenchmarkScoreDoc {
	userId: string;
	seasonId: string;
	wodName: string;
	rawScore: string | number;
	scaleUsed: string;
	beltEarned: string;
	pointsAwarded: number;
	dateRecorded: ReturnType<typeof serverTimestamp>;
}

/**
 * Add a benchmark (or milestone) score document to Firestore.
 *
 * @returns The auto-generated document ID.
 */
export async function logBenchmarkScore(
	userId: string,
	wodName: WodName | string,
	rawScore: string | number,
	scaleUsed: string,
	beltEarned: BeltLevel | string,
	pointsAwarded: number,
	seasonId: string = DEFAULT_SEASON_ID
): Promise<string> {
	const payload: BenchmarkScoreDoc = {
		userId,
		seasonId,
		wodName,
		rawScore,
		scaleUsed,
		beltEarned,
		pointsAwarded,
		dateRecorded: serverTimestamp()
	};

	const docRef = await addDoc(collection(db, 'benchmark_scores'), payload);
	return docRef.id;
}

// ─── User Points ────────────────────────────────────────────────────────────

/**
 * Update (or create) the user's document with new total points and overall belt.
 *
 * Uses `setDoc` with `merge: true` so it creates the document on first write
 * and only overwrites the specified fields on subsequent writes.
 */
export async function updateUserPoints(
	userId: string,
	totalPoints: number,
	overallBelt: string
): Promise<void> {
	const userRef = doc(db, 'users', userId);
	await setDoc(
		userRef,
		{
			totalPoints,
			currentOverallBelt: overallBelt,
			lastUpdated: serverTimestamp()
		},
		{ merge: true }
	);
}

/**
 * Ensure a user document exists with baseline fields.
 * Called on first login so the coach dashboard can discover athletes.
 * Uses merge so it never overwrites existing data.
 */
export async function ensureUserDoc(
	userId: string,
	displayName: string,
	email: string
): Promise<void> {
	const userRef = doc(db, 'users', userId);
	const snap = await getDoc(userRef);

	if (snap.exists()) {
		// Document already exists — only update profile info, never reset points/belt
		await setDoc(
			userRef,
			{
				displayName,
				email,
				lastUpdated: serverTimestamp()
			},
			{ merge: true }
		);
	} else {
		// First-time user — create with default points/belt
		await setDoc(userRef, {
			displayName,
			email,
			role: 'athlete',
			totalPoints: 0,
			currentOverallBelt: 'None',
			lastUpdated: serverTimestamp()
		});
	}
}

/**
 * Fetch the user's current total points from Firestore.
 * Returns 0 if the document doesn't exist yet.
 */
export async function getUserPoints(userId: string): Promise<number> {
	const userRef = doc(db, 'users', userId);
	const snap = await getDoc(userRef);
	if (!snap.exists()) return 0;
	return snap.data()?.totalPoints ?? 0;
}

// ─── User Profile ───────────────────────────────────────────────────────────

export interface UserProfile {
	totalPoints: number;
	currentOverallBelt: string;
	lastUpdated?: Date | null;
}

/**
 * Fetch the user's profile document (totalPoints, currentOverallBelt).
 * Returns sensible defaults if the document doesn't exist yet.
 */
export async function getUserProfile(userId: string): Promise<UserProfile> {
	const userRef = doc(db, 'users', userId);
	const snap = await getDoc(userRef);
	if (!snap.exists()) {
		return { totalPoints: 0, currentOverallBelt: 'None', lastUpdated: null };
	}
	const data = snap.data();
	return {
		totalPoints: data?.totalPoints ?? 0,
		currentOverallBelt: data?.currentOverallBelt ?? 'None',
		lastUpdated: data?.lastUpdated?.toDate?.() ?? null
	};
}

// ─── User Scores ────────────────────────────────────────────────────────────

export interface ScoreRecord {
	id: string;
	wodName: string;
	rawScore: string | number;
	scaleUsed: string;
	beltEarned: string;
	pointsAwarded: number;
	dateRecorded: Date | null;
}

// ─── Coach / Admin ──────────────────────────────────────────────────────────

export interface AthleteRecord {
	uid: string;
	displayName: string;
	email: string;
	totalPoints: number;
	currentOverallBelt: string;
}

/**
 * Fetch all users with role === 'athlete'.
 * Returns an array sorted by totalPoints descending.
 */
export async function getAllAthletes(): Promise<AthleteRecord[]> {
	const usersRef = collection(db, 'users');
	const q = query(usersRef, where('role', '==', 'athlete'));
	const snapshot = await getDocs(q);

	const athletes: AthleteRecord[] = snapshot.docs.map((d) => {
		const data = d.data();
		return {
			uid: d.id,
			displayName: data.displayName ?? '',
			email: data.email ?? '',
			totalPoints: data.totalPoints ?? 0,
			currentOverallBelt: data.currentOverallBelt ?? 'None'
		};
	});

	// Sort by points descending by default
	athletes.sort((a, b) => b.totalPoints - a.totalPoints);
	return athletes;
}

/**
 * Fetch the role field for a given user.
 * Returns 'athlete' by default if the document or field doesn't exist.
 */
export async function getUserRole(userId: string): Promise<string> {
	const userRef = doc(db, 'users', userId);
	const snap = await getDoc(userRef);
	if (!snap.exists()) return 'athlete';
	return snap.data()?.role ?? 'athlete';
}

// ─── Leaderboard ────────────────────────────────────────────────────────────

export interface LeaderboardEntry {
	uid: string;
	displayName: string;
	email: string;
	totalPoints: number;
	currentOverallBelt: string;
}

/**
 * Fetch the top 50 athletes ordered by totalPoints descending.
 * Used for the public leaderboard view.
 */
export async function getLeaderboard(limit_: number = 50): Promise<LeaderboardEntry[]> {
	const usersRef = collection(db, 'users');
	const q = query(
		usersRef,
		where('role', '==', 'athlete'),
		orderBy('totalPoints', 'desc')
	);
	const snapshot = await getDocs(q);

	const entries: LeaderboardEntry[] = snapshot.docs.slice(0, limit_).map((d) => {
		const data = d.data();
		return {
			uid: d.id,
			displayName: data.displayName ?? '',
			email: data.email ?? '',
			totalPoints: data.totalPoints ?? 0,
			currentOverallBelt: data.currentOverallBelt ?? 'None'
		};
	});

	return entries;
}

// ─── User Scores (continued) ────────────────────────────────────────────────

// ─── Score Migration ────────────────────────────────────────────────────────

/**
 * Parse a raw benchmark_scores document back into a ScoreInput
 * so it can be re-evaluated by calculateScore().
 *
 * This is intentionally lenient — if a field is present it's included,
 * otherwise it's left undefined and calculateScore() will use its defaults.
 */
function docToScoreInput(data: Record<string, unknown>): ScoreInput {
	const input: ScoreInput = {
		wodName: data.wodName as WodNameEnum,
		gender: (data.gender as Gender) ?? Gender.Male,
		scale: (data.scaleUsed as ScaleType) ?? ScaleType.Rx
	};

	// Parse rawScore — could be a time string "MM:SS", a number, or a JSON object
	const raw = data.rawScore;

	// Some WODs store structured data as a JSON string
	let parsed: Record<string, unknown> = {};
	if (typeof raw === 'string') {
		try {
			parsed = JSON.parse(raw);
		} catch {
			// Not JSON — might be a time string or plain number string
		}
	}

	// Time-based WODs
	if (data.timeSeconds !== undefined) {
		input.timeSeconds = Number(data.timeSeconds);
	} else if (typeof raw === 'string' && raw.includes(':')) {
		input.timeSeconds = parseTime(raw);
	} else if (parsed.timeSeconds !== undefined) {
		input.timeSeconds = Number(parsed.timeSeconds);
	} else if (parsed.time !== undefined) {
		input.timeSeconds = parseTime(parsed.time as string | number);
	}

	// Weight-based fields
	if (data.weightKg !== undefined) input.weightKg = Number(data.weightKg);
	else if (parsed.weightKg !== undefined) input.weightKg = Number(parsed.weightKg);

	if (data.bodyweightKg !== undefined) input.bodyweightKg = Number(data.bodyweightKg);
	else if (parsed.bodyweightKg !== undefined) input.bodyweightKg = Number(parsed.bodyweightKg);

	if (data.oneArm !== undefined) input.oneArm = Boolean(data.oneArm);
	else if (parsed.oneArm !== undefined) input.oneArm = Boolean(parsed.oneArm);

	// Rounds
	if (data.rounds !== undefined) input.rounds = Number(data.rounds);
	else if (parsed.rounds !== undefined) input.rounds = Number(parsed.rounds);
	else if (typeof raw === 'number' && input.wodName === WodNameEnum.Open11_1) {
		input.rounds = raw;
	}

	// Reps
	if (data.reps !== undefined) input.reps = Number(data.reps);
	else if (parsed.reps !== undefined) input.reps = Number(parsed.reps);
	else if (typeof raw === 'number' && input.wodName === WodNameEnum.FightGoneBad) {
		input.reps = raw;
	}

	// Attempt number (Fight Gone Bad)
	if (data.attemptNumber !== undefined) input.attemptNumber = Number(data.attemptNumber);
	else if (parsed.attemptNumber !== undefined) input.attemptNumber = Number(parsed.attemptNumber);

	// Weightlifting
	if (data.snatchKg !== undefined) input.snatchKg = Number(data.snatchKg);
	else if (parsed.snatchKg !== undefined) input.snatchKg = Number(parsed.snatchKg);

	if (data.cleanAndJerkKg !== undefined) input.cleanAndJerkKg = Number(data.cleanAndJerkKg);
	else if (parsed.cleanAndJerkKg !== undefined)
		input.cleanAndJerkKg = Number(parsed.cleanAndJerkKg);

	// CrossFit Total
	if (data.backSquatKg !== undefined) input.backSquatKg = Number(data.backSquatKg);
	else if (parsed.backSquatKg !== undefined) input.backSquatKg = Number(parsed.backSquatKg);

	if (data.pressKg !== undefined) input.pressKg = Number(data.pressKg);
	else if (parsed.pressKg !== undefined) input.pressKg = Number(parsed.pressKg);

	if (data.deadliftKg !== undefined) input.deadliftKg = Number(data.deadliftKg);
	else if (parsed.deadliftKg !== undefined) input.deadliftKg = Number(parsed.deadliftKg);

	// Murph attendance
	if (data.attended !== undefined) input.attended = Boolean(data.attended);
	else if (parsed.attended !== undefined) input.attended = Boolean(parsed.attended);

	// Gender may also be stored at the top level of the doc
	if (data.gender !== undefined) input.gender = data.gender as Gender;
	else if (parsed.gender !== undefined) input.gender = parsed.gender as Gender;

	return input;
}

export interface MigrationResult {
	totalScoresProcessed: number;
	scoresUpdated: number;
	usersUpdated: number;
	errors: Array<{ scoreId: string; error: string }>;
}

/**
 * Re-evaluate every benchmark score in the given season using the current
 * calculator logic, then recalculate each affected user's totalPoints and
 * currentOverallBelt.
 *
 * This is safe to run multiple times — it's idempotent.
 *
 * @param seasonId - The season to migrate. Defaults to the current season.
 * @returns A summary of what was changed.
 */
export async function migrateSeasonScores(
	seasonId?: string
): Promise<MigrationResult> {
	const activeSeason = seasonId ?? (await getCurrentSeasonId());

	const result: MigrationResult = {
		totalScoresProcessed: 0,
		scoresUpdated: 0,
		usersUpdated: 0,
		errors: []
	};

	// 1. Fetch all scores for the season
	const scoresRef = collection(db, 'benchmark_scores');
	const q = query(scoresRef, where('seasonId', '==', activeSeason));
	const snapshot = await getDocs(q);

	// Track per-user point totals: userId → total points
	const userPoints: Map<string, number> = new Map();

	// 2. Re-evaluate each score
	for (const scoreDoc of snapshot.docs) {
		result.totalScoresProcessed++;
		const data = scoreDoc.data();
		const userId = data.userId as string;

		try {
			const input = docToScoreInput(data);
			const newResult = calculateScore(input);

			const oldBelt = data.beltEarned as string;
			const oldPoints = data.pointsAwarded as number;

			// Accumulate new points for this user
			const currentTotal = userPoints.get(userId) ?? 0;
			userPoints.set(userId, currentTotal + newResult.pointsAwarded);

			// Only write if something changed
			if (newResult.beltEarned !== oldBelt || newResult.pointsAwarded !== oldPoints) {
				const scoreRef = doc(db, 'benchmark_scores', scoreDoc.id);
				await setDoc(
					scoreRef,
					{
						beltEarned: newResult.beltEarned,
						pointsAwarded: newResult.pointsAwarded,
						lastMigrated: serverTimestamp()
					},
					{ merge: true }
				);
				result.scoresUpdated++;
			}
		} catch (err) {
			result.errors.push({
				scoreId: scoreDoc.id,
				error: err instanceof Error ? err.message : String(err)
			});
			// Still count existing points so we don't zero out the user
			const currentTotal = userPoints.get(userId) ?? 0;
			userPoints.set(userId, currentTotal + ((data.pointsAwarded as number) ?? 0));
		}
	}

	// 3. Update each user's totalPoints and currentOverallBelt
	for (const [userId, totalPoints] of userPoints) {
		const overallBelt = calculateOverallBelt(totalPoints);
		await updateUserPoints(userId, totalPoints, overallBelt);
		result.usersUpdated++;
	}

	return result;
}

/**
 * Fetch all benchmark score documents for a user in a given season,
 * ordered by dateRecorded descending (most recent first).
 */
export async function getUserScores(
	userId: string,
	seasonId: string = DEFAULT_SEASON_ID
): Promise<ScoreRecord[]> {
	const scoresRef = collection(db, 'benchmark_scores');
	const q = query(
		scoresRef,
		where('userId', '==', userId),
		where('seasonId', '==', seasonId),
		orderBy('dateRecorded', 'desc')
	);
	const snapshot = await getDocs(q);

	return snapshot.docs.map((d) => {
		const data = d.data();
		return {
			id: d.id,
			wodName: data.wodName ?? '',
			rawScore: data.rawScore ?? '',
			scaleUsed: data.scaleUsed ?? '',
			beltEarned: data.beltEarned ?? '',
			pointsAwarded: data.pointsAwarded ?? 0,
			dateRecorded: data.dateRecorded?.toDate?.() ?? null
		};
	});
}
