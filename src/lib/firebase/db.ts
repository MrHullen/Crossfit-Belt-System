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
	serverTimestamp
} from 'firebase/firestore';
import { db } from '$lib/firebase/firebase';
import type { BeltLevel, WodName } from '$lib/types/belts';

/** The current scoring season. Change this each reset cycle. */
const SEASON_ID = '2026_season_1';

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
	pointsAwarded: number
): Promise<string> {
	const payload: BenchmarkScoreDoc = {
		userId,
		seasonId: SEASON_ID,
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
 * Fetch the user's current total points from Firestore.
 * Returns 0 if the document doesn't exist yet.
 */
export async function getUserPoints(userId: string): Promise<number> {
	const userRef = doc(db, 'users', userId);
	const snap = await getDoc(userRef);
	if (!snap.exists()) return 0;
	return snap.data()?.totalPoints ?? 0;
}
