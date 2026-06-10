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
import type { BeltLevel, WodName } from '$lib/types/belts';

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
	/** Structured input fields preserved for future re-evaluation / migration. */
	scoreInput?: Record<string, unknown>;
}

/**
 * Add a benchmark (or milestone) score document to Firestore.
 *
 * @param scoreInput - Optional structured input fields (from ScoreInput) to
 *   persist alongside the raw score. This allows future migrations to
 *   re-evaluate scores without losing the original input data.
 * @returns The auto-generated document ID.
 */
export async function logBenchmarkScore(
	userId: string,
	wodName: WodName | string,
	rawScore: string | number,
	scaleUsed: string,
	beltEarned: BeltLevel | string,
	pointsAwarded: number,
	seasonId: string = DEFAULT_SEASON_ID,
	scoreInput?: Record<string, unknown>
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

	if (scoreInput) {
		payload.scoreInput = scoreInput;
	}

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
