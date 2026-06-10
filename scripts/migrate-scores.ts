/**
 * One-off migration script to re-evaluate all benchmark scores
 * in the current season using the corrected belt calculator logic.
 *
 * Uses the Firebase Admin SDK to bypass Firestore security rules.
 *
 * Prerequisites:
 *   1. Download a service account key from Firebase Console →
 *      Project Settings → Service Accounts → Generate New Private Key.
 *   2. Save it as `serviceAccountKey.json` in the project root
 *      (already in .gitignore).
 *
 * Usage:
 *   npx vite-node scripts/migrate-scores.ts
 *
 * Optional: pass a season ID as an argument:
 *   npx vite-node scripts/migrate-scores.ts 2026_season_1
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { calculateScore, calculateOverallBelt, parseTime } from '../src/lib/utils/beltCalculator';
import { Gender, ScaleType, WodName } from '../src/lib/types/belts';
import type { ScoreInput } from '../src/lib/types/belts';

// ─── Firebase Admin Init ────────────────────────────────────────────────────

const serviceAccountPath = resolve(process.cwd(), 'serviceAccountKey.json');
let serviceAccount: Record<string, string>;
try {
	serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf-8'));
} catch {
	console.error('  ❌ Could not read serviceAccountKey.json');
	console.error('     Download it from Firebase Console → Project Settings → Service Accounts');
	console.error(`     Expected path: ${serviceAccountPath}`);
	process.exit(1);
}

initializeApp({ credential: cert(serviceAccount) });
const db = getFirestore();

// ─── Document → ScoreInput parser ───────────────────────────────────────────

function docToScoreInput(data: Record<string, unknown>): ScoreInput {
	// Prefer the structured scoreInput field if it was persisted
	const si = (data.scoreInput as Record<string, unknown>) ?? {};

	const input: ScoreInput = {
		wodName: (si.wodName as WodName) ?? (data.wodName as WodName),
		gender: (si.gender as Gender) ?? (data.gender as Gender) ?? Gender.Male,
		scale: (si.scale as ScaleType) ?? (data.scaleUsed as ScaleType) ?? ScaleType.Rx
	};

	const raw = data.rawScore;

	let parsed: Record<string, unknown> = {};
	if (typeof raw === 'string') {
		try {
			parsed = JSON.parse(raw);
		} catch {
			// Not JSON
		}
	}

	// Merge scoreInput fields into parsed so the field extraction below picks them up
	parsed = { ...parsed, ...si };

	// Time
	if (data.timeSeconds !== undefined) input.timeSeconds = Number(data.timeSeconds);
	else if (typeof raw === 'string' && raw.includes(':')) input.timeSeconds = parseTime(raw);
	else if (parsed.timeSeconds !== undefined) input.timeSeconds = Number(parsed.timeSeconds);
	else if (parsed.time !== undefined) input.timeSeconds = parseTime(parsed.time as string | number);

	// Weight
	if (data.weightKg !== undefined) input.weightKg = Number(data.weightKg);
	else if (parsed.weightKg !== undefined) input.weightKg = Number(parsed.weightKg);

	if (data.bodyweightKg !== undefined) input.bodyweightKg = Number(data.bodyweightKg);
	else if (parsed.bodyweightKg !== undefined) input.bodyweightKg = Number(parsed.bodyweightKg);

	if (data.oneArm !== undefined) input.oneArm = Boolean(data.oneArm);
	else if (parsed.oneArm !== undefined) input.oneArm = Boolean(parsed.oneArm);

	// Rounds
	if (data.rounds !== undefined) input.rounds = Number(data.rounds);
	else if (parsed.rounds !== undefined) input.rounds = Number(parsed.rounds);
	else if (typeof raw === 'number' && input.wodName === WodName.Open11_1) input.rounds = raw;

	// Reps
	if (data.reps !== undefined) input.reps = Number(data.reps);
	else if (parsed.reps !== undefined) input.reps = Number(parsed.reps);
	else if (typeof raw === 'number' && input.wodName === WodName.FightGoneBad) input.reps = raw;

	// Attempt
	if (data.attemptNumber !== undefined) input.attemptNumber = Number(data.attemptNumber);
	else if (parsed.attemptNumber !== undefined) input.attemptNumber = Number(parsed.attemptNumber);

	// Weightlifting
	if (data.snatchKg !== undefined) input.snatchKg = Number(data.snatchKg);
	else if (parsed.snatchKg !== undefined) input.snatchKg = Number(parsed.snatchKg);

	if (data.cleanAndJerkKg !== undefined) input.cleanAndJerkKg = Number(data.cleanAndJerkKg);
	else if (parsed.cleanAndJerkKg !== undefined) input.cleanAndJerkKg = Number(parsed.cleanAndJerkKg);

	// CF Total
	if (data.backSquatKg !== undefined) input.backSquatKg = Number(data.backSquatKg);
	else if (parsed.backSquatKg !== undefined) input.backSquatKg = Number(parsed.backSquatKg);

	if (data.pressKg !== undefined) input.pressKg = Number(data.pressKg);
	else if (parsed.pressKg !== undefined) input.pressKg = Number(parsed.pressKg);

	if (data.deadliftKg !== undefined) input.deadliftKg = Number(data.deadliftKg);
	else if (parsed.deadliftKg !== undefined) input.deadliftKg = Number(parsed.deadliftKg);

	// Murph
	if (data.attended !== undefined) input.attended = Boolean(data.attended);
	else if (parsed.attended !== undefined) input.attended = Boolean(parsed.attended);

	if (data.gender !== undefined) input.gender = data.gender as Gender;
	else if (parsed.gender !== undefined) input.gender = parsed.gender as Gender;

	return input;
}

// ─── Migration ──────────────────────────────────────────────────────────────

interface MigrationResult {
	totalScoresProcessed: number;
	scoresUpdated: number;
	usersUpdated: number;
	skipped: string[];
	errors: Array<{ scoreId: string; error: string }>;
}

async function getCurrentSeasonId(): Promise<string> {
	const snap = await db.doc('settings/global').get();
	if (!snap.exists) return '2026_season_1';
	return (snap.data()?.currentSeasonId as string) ?? '2026_season_1';
}

async function migrateSeasonScores(seasonId?: string): Promise<MigrationResult> {
	const activeSeason = seasonId ?? (await getCurrentSeasonId());

	const result: MigrationResult = {
		totalScoresProcessed: 0,
		scoresUpdated: 0,
		usersUpdated: 0,
		skipped: [],
		errors: []
	};

	const snapshot = await db
		.collection('benchmark_scores')
		.where('seasonId', '==', activeSeason)
		.get();

	const userPoints = new Map<string, number>();

	for (const scoreDoc of snapshot.docs) {
		result.totalScoresProcessed++;
		const data = scoreDoc.data();
		const userId = data.userId as string;

		const oldBelt = data.beltEarned as string;
		const oldPoints = (data.pointsAwarded as number) ?? 0;

		try {
			const input = docToScoreInput(data);
			const newResult = calculateScore(input);

			const currentTotal = userPoints.get(userId) ?? 0;
			userPoints.set(userId, currentTotal + newResult.pointsAwarded);

			if (newResult.beltEarned !== oldBelt || newResult.pointsAwarded !== oldPoints) {
				await scoreDoc.ref.update({
					beltEarned: newResult.beltEarned,
					pointsAwarded: newResult.pointsAwarded,
					lastMigrated: new Date()
				});
				result.scoresUpdated++;
			}
		} catch {
			// Cannot re-evaluate (missing raw input fields in Firestore).
			// Keep the existing belt/points — they were calculated at log time.
			const currentTotal = userPoints.get(userId) ?? 0;
			userPoints.set(userId, currentTotal + oldPoints);
			result.skipped.push(scoreDoc.id);
		}
	}

	for (const [userId, totalPoints] of userPoints) {
		const overallBelt = calculateOverallBelt(totalPoints);
		await db.doc(`users/${userId}`).set(
			{
				totalPoints,
				currentOverallBelt: overallBelt,
				lastUpdated: new Date()
			},
			{ merge: true }
		);
		result.usersUpdated++;
	}

	return result;
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
	const seasonId = process.argv[2] || undefined;

	console.log('═══════════════════════════════════════════════════');
	console.log('  CrossFit Belt System — Score Migration');
	console.log('═══════════════════════════════════════════════════');
	console.log(`  Season: ${seasonId ?? '(current season)'}`);
	console.log('');

	try {
		const result = await migrateSeasonScores(seasonId);

		console.log('  ✅ Migration complete!');
		console.log('');
		console.log(`  Scores processed: ${result.totalScoresProcessed}`);
		console.log(`  Scores updated:   ${result.scoresUpdated}`);
		console.log(`  Scores skipped:   ${result.skipped.length} (kept existing belt/points)`);
		console.log(`  Users updated:    ${result.usersUpdated}`);

		if (result.errors.length > 0) {
			console.log('');
			console.log(`  ⚠️  ${result.errors.length} error(s):`);
			for (const err of result.errors) {
				console.log(`    - ${err.scoreId}: ${err.error}`);
			}
		}

		console.log('');
		console.log('═══════════════════════════════════════════════════');
	} catch (err) {
		console.error('  ❌ Migration failed:', err);
		process.exit(1);
	}
}

main();
