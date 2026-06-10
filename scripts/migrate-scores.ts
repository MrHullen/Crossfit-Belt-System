/**
 * One-off migration script to re-evaluate all benchmark scores
 * in the current season using the corrected belt calculator logic.
 *
 * Usage:
 *   npx vite-node scripts/migrate-scores.ts
 *
 * Optional: pass a season ID as an argument:
 *   npx vite-node scripts/migrate-scores.ts 2026_season_1
 */

import { migrateSeasonScores } from '../src/lib/firebase/db';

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
