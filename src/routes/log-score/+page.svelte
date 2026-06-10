<script lang="ts">
	import { goto } from '$app/navigation';
	import { authStore, seasonStore } from '$lib/stores/authStore';
	import { calculateScore, calculateOverallBelt } from '$lib/utils/beltCalculator';
	import { logBenchmarkScore, updateUserPoints, getUserPoints } from '$lib/firebase/db';
	import {
		WodName,
		ScaleType,
		Gender,
		BeltLevel,
		BELT_POINTS,
		type ScoreInput
	} from '$lib/types/belts';

	// ─── Auth state ─────────────────────────────────────────────────────────
	let uid = $state('');
	let userEmail = $state('');

	authStore.subscribe((state) => {
		uid = state.uid ?? '';
		userEmail = state.email ?? '';
	});

	// ─── Season state ───────────────────────────────────────────────────────
	let seasonId = $state('2026_season_1');

	seasonStore.subscribe((state) => {
		seasonId = state.seasonId;
	});

	// ─── Form state ─────────────────────────────────────────────────────────
	let selectedWod = $state<WodName>(WodName.TurkishGetUp);
	let scale = $state<ScaleType>(ScaleType.Rx);
	let gender = $state<Gender>(Gender.Male);

	// Generic score fields
	let weightKg = $state<number | undefined>(undefined);
	let oneArm = $state(false);
	let bodyweightKg = $state<number | undefined>(undefined);
	let rounds = $state<number | undefined>(undefined);
	let timeMinutes = $state<number | undefined>(undefined);
	let timeSeconds = $state<number | undefined>(undefined);
	let reps = $state<number | undefined>(undefined);
	let attemptNumber = $state<number>(1);
	let snatchKg = $state<number | undefined>(undefined);
	let cleanAndJerkKg = $state<number | undefined>(undefined);
	let backSquatKg = $state<number | undefined>(undefined);
	let pressKg = $state<number | undefined>(undefined);
	let deadliftKg = $state<number | undefined>(undefined);
	let attended = $state(false);

	// UI state
	let submitting = $state(false);
	let errorMsg = $state('');
	let successResult = $state<{ belt: string; points: number; overall: string } | null>(null);

	// ─── WOD metadata for conditional rendering ─────────────────────────────

	const ALL_WODS = Object.values(WodName);

	let needsWeight = $derived(selectedWod === WodName.TurkishGetUp);
	let needsOneArm = $derived(selectedWod === WodName.TurkishGetUp);
	let needsBodyweight = $derived(
		selectedWod === WodName.TurkishGetUp || selectedWod === WodName.CrossFitTotal
	);
	let needsRounds = $derived(selectedWod === WodName.Open11_1);
	let needsTime = $derived(
		[WodName.Open24_1, WodName.Helen, WodName.Amanda, WodName.Murph].includes(selectedWod)
	);
	let needsReps = $derived(
		selectedWod === WodName.Open24_1 || selectedWod === WodName.FightGoneBad
	);
	let needsAttempt = $derived(selectedWod === WodName.FightGoneBad);
	let needsWeightlifting = $derived(selectedWod === WodName.Weightlifting);
	let needsCFTotal = $derived(selectedWod === WodName.CrossFitTotal);
	let needsAttended = $derived(selectedWod === WodName.Murph);

	// ─── Helpers ────────────────────────────────────────────────────────────

	function computeTimeSeconds(): number | undefined {
		if (timeMinutes === undefined && timeSeconds === undefined) return undefined;
		return ((timeMinutes ?? 0) * 60) + (timeSeconds ?? 0);
	}

	function buildRawScoreLabel(): string | number {
		if (needsWeight) return `${weightKg ?? 0}kg${oneArm ? ' (one arm)' : ''}`;
		if (needsRounds) return `${rounds ?? 0} rounds`;
		if (needsTime && computeTimeSeconds() !== undefined) {
			const m = timeMinutes ?? 0;
			const s = timeSeconds ?? 0;
			return `${m}:${String(s).padStart(2, '0')}`;
		}
		if (needsReps) return `${reps ?? 0} reps`;
		if (needsWeightlifting) return `S:${snatchKg ?? 0} C&J:${cleanAndJerkKg ?? 0}`;
		if (needsCFTotal) return `BSQ:${backSquatKg ?? 0} P:${pressKg ?? 0} DL:${deadliftKg ?? 0}`;
		if (needsAttended && attended) return 'Attended';
		return '—';
	}

	function resetForm() {
		weightKg = undefined;
		oneArm = false;
		bodyweightKg = undefined;
		rounds = undefined;
		timeMinutes = undefined;
		timeSeconds = undefined;
		reps = undefined;
		attemptNumber = 1;
		snatchKg = undefined;
		cleanAndJerkKg = undefined;
		backSquatKg = undefined;
		pressKg = undefined;
		deadliftKg = undefined;
		attended = false;
	}

	// ─── Submit ─────────────────────────────────────────────────────────────

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		errorMsg = '';
		successResult = null;

		if (!uid) {
			errorMsg = 'You must be logged in.';
			return;
		}

		// Build the ScoreInput
		const input: ScoreInput = {
			wodName: selectedWod,
			gender,
			scale,
			weightKg: needsWeight ? weightKg : undefined,
			oneArm: needsOneArm ? oneArm : undefined,
			bodyweightKg: needsBodyweight ? bodyweightKg : undefined,
			rounds: needsRounds ? rounds : undefined,
			timeSeconds: needsTime ? computeTimeSeconds() : undefined,
			reps: needsReps ? reps : undefined,
			attemptNumber: needsAttempt ? attemptNumber : undefined,
			snatchKg: needsWeightlifting ? snatchKg : undefined,
			cleanAndJerkKg: needsWeightlifting ? cleanAndJerkKg : undefined,
			backSquatKg: needsCFTotal ? backSquatKg : undefined,
			pressKg: needsCFTotal ? pressKg : undefined,
			deadliftKg: needsCFTotal ? deadliftKg : undefined,
			attended: needsAttended ? attended : undefined
		};

		// Calculate belt
		let result;
		try {
			result = calculateScore(input);
		} catch (err: any) {
			errorMsg = err.message ?? 'Invalid score input.';
			return;
		}

		submitting = true;

		try {
			// 1. Log the score to Firestore (include structured input for future migrations)
			await logBenchmarkScore(
				uid,
				result.wodName,
				buildRawScoreLabel(),
				scale,
				result.beltEarned,
				result.pointsAwarded,
				seasonId,
				input as Record<string, unknown>
			);

			// 2. Update user's total points
			const currentPoints = await getUserPoints(uid);
			const newTotal = currentPoints + result.pointsAwarded;
			const overallBelt = calculateOverallBelt(newTotal);
			await updateUserPoints(uid, newTotal, overallBelt);

			successResult = {
				belt: result.beltEarned,
				points: result.pointsAwarded,
				overall: overallBelt
			};

			resetForm();
		} catch (err: any) {
			errorMsg = err.message ?? 'Failed to save score.';
		} finally {
			submitting = false;
		}
	}

	// ─── Belt colour mapping for the success badge ──────────────────────────

	function beltColourClass(belt: string): string {
		switch (belt) {
			case BeltLevel.Black: return 'bg-gray-800 text-white ring-1 ring-gray-600';
			case BeltLevel.Red: return 'bg-red-600 text-white';
			case BeltLevel.Blue: return 'bg-blue-500 text-white';
			case BeltLevel.Yellow: return 'bg-yellow-400 text-gray-900';
			case BeltLevel.White: return 'bg-white text-gray-900';
			default: return 'bg-gray-700 text-gray-400';
		}
	}
</script>

<svelte:head>
	<title>Log Score — CrossFit Thao Dien</title>
</svelte:head>

<div class="min-h-screen bg-gray-950 text-white">
	<!-- Top bar -->
	<header class="border-b border-gray-800 bg-gray-900">
		<div class="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
			<a href="/dashboard" class="text-lg font-bold tracking-tight hover:text-gray-300">
				← Dashboard
			</a>
			<span class="text-sm text-gray-400">{userEmail}</span>
		</div>
	</header>

	<main class="mx-auto max-w-3xl px-4 py-10">
		<div class="rounded-2xl bg-gray-900 p-8 shadow-xl">
			<h2 class="mb-6 text-2xl font-bold">Log Workout Score</h2>

			<!-- Success message -->
			{#if successResult}
				<div class="mb-6 rounded-xl bg-green-900/40 p-6 text-center">
					<p class="text-lg font-semibold text-green-300">Score Saved!</p>
					<div class="mt-3 flex items-center justify-center gap-3">
						<span class="text-sm text-gray-400">Belt Earned:</span>
						<span class="rounded-full px-4 py-1 text-sm font-bold {beltColourClass(successResult.belt)}">
							{successResult.belt}
						</span>
					</div>
					<p class="mt-2 text-sm text-gray-400">
						+{successResult.points} points · Overall: <span class="font-semibold text-white">{successResult.overall}</span>
					</p>
				</div>
			{/if}

			<!-- Error message -->
			{#if errorMsg}
				<div class="mb-6 rounded-lg bg-red-900/50 p-4 text-center text-sm text-red-300">
					{errorMsg}
				</div>
			{/if}

			<form onsubmit={handleSubmit} class="space-y-6">
				<!-- WOD Selection -->
				<div>
					<label for="wod" class="mb-1 block text-sm font-medium text-gray-300">Workout</label>
					<select
						id="wod"
						bind:value={selectedWod}
						class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
					>
						{#each ALL_WODS as wod}
							<option value={wod}>{wod}</option>
						{/each}
					</select>
				</div>

				<!-- Gender -->
				<div>
					<label for="gender" class="mb-1 block text-sm font-medium text-gray-300">Gender</label>
					<select
						id="gender"
						bind:value={gender}
						class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
					>
						<option value={Gender.Male}>Male</option>
						<option value={Gender.Female}>Female</option>
					</select>
				</div>

				<!-- Scale -->
				<div>
					<label for="scale" class="mb-1 block text-sm font-medium text-gray-300">Scale</label>
					<select
						id="scale"
						bind:value={scale}
						class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
					>
						<option value={ScaleType.Rx}>Rx</option>
						<option value={ScaleType.Scaled}>Scaled</option>
					</select>
				</div>

				<!-- ─── Conditional Fields ──────────────────────────────────── -->

				<!-- Bodyweight (TGU Black, CF Total) -->
				{#if needsBodyweight}
					<div>
						<label for="bodyweight" class="mb-1 block text-sm font-medium text-gray-300">Bodyweight (kg)</label>
						<input
							id="bodyweight"
							type="number"
							step="0.1"
							min="0"
							bind:value={bodyweightKg}
							placeholder="e.g. 75"
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
						/>
					</div>
				{/if}

				<!-- Weight lifted (TGU) -->
				{#if needsWeight}
					<div>
						<label for="weight" class="mb-1 block text-sm font-medium text-gray-300">Weight Lifted (kg)</label>
						<input
							id="weight"
							type="number"
							step="0.5"
							min="0"
							bind:value={weightKg}
							placeholder="e.g. 24"
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
						/>
					</div>
				{/if}

				<!-- One arm (TGU) -->
				{#if needsOneArm}
					<label class="flex items-center gap-3 text-sm text-gray-300">
						<input
							type="checkbox"
							bind:checked={oneArm}
							class="h-4 w-4 rounded border-gray-600 bg-gray-800 text-blue-500 focus:ring-blue-500"
						/>
						Performed one-arm
					</label>
				{/if}

				<!-- Rounds (Open 11.1) -->
				{#if needsRounds}
					<div>
						<label for="rounds" class="mb-1 block text-sm font-medium text-gray-300">Rounds Completed</label>
						<input
							id="rounds"
							type="number"
							min="0"
							bind:value={rounds}
							placeholder="e.g. 5"
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
						/>
					</div>
				{/if}

				<!-- Time (Open 24.1, Helen, Amanda, Murph) -->
				{#if needsTime}
					<div>
						<span class="mb-1 block text-sm font-medium text-gray-300">Time</span>
						<div class="flex gap-3">
							<div class="flex-1">
								<input
									type="number"
									min="0"
									bind:value={timeMinutes}
									placeholder="Min"
									class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
								/>
							</div>
							<span class="flex items-center text-gray-500">:</span>
							<div class="flex-1">
								<input
									type="number"
									min="0"
									max="59"
									bind:value={timeSeconds}
									placeholder="Sec"
									class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
								/>
							</div>
						</div>
					</div>
				{/if}

				<!-- Reps (Open 24.1 Blue, FGB) -->
				{#if needsReps}
					<div>
						<label for="reps" class="mb-1 block text-sm font-medium text-gray-300">Total Reps</label>
						<input
							id="reps"
							type="number"
							min="0"
							bind:value={reps}
							placeholder="e.g. 285"
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
						/>
					</div>
				{/if}

				<!-- Attempt number (FGB) -->
				{#if needsAttempt}
					<div>
						<label for="attempt" class="mb-1 block text-sm font-medium text-gray-300">Attempt Number</label>
						<select
							id="attempt"
							bind:value={attemptNumber}
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
						>
							<option value={1}>1st Attempt</option>
							<option value={2}>2nd Attempt</option>
							<option value={3}>3rd Attempt</option>
						</select>
					</div>
				{/if}

				<!-- Weightlifting (Snatch + C&J) -->
				{#if needsWeightlifting}
					<div class="grid grid-cols-2 gap-4">
						<div>
							<label for="snatch" class="mb-1 block text-sm font-medium text-gray-300">Snatch (kg)</label>
							<input
								id="snatch"
								type="number"
								min="0"
								step="0.5"
								bind:value={snatchKg}
								placeholder="e.g. 70"
								class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
							/>
						</div>
						<div>
							<label for="cj" class="mb-1 block text-sm font-medium text-gray-300">Clean & Jerk (kg)</label>
							<input
								id="cj"
								type="number"
								min="0"
								step="0.5"
								bind:value={cleanAndJerkKg}
								placeholder="e.g. 85"
								class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
							/>
						</div>
					</div>
				{/if}

				<!-- CrossFit Total (BSQ, Press, DL) -->
				{#if needsCFTotal}
					<div class="grid grid-cols-3 gap-4">
						<div>
							<label for="bsq" class="mb-1 block text-sm font-medium text-gray-300">Back Squat (kg)</label>
							<input
								id="bsq"
								type="number"
								min="0"
								step="0.5"
								bind:value={backSquatKg}
								placeholder="e.g. 140"
								class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
							/>
						</div>
						<div>
							<label for="press" class="mb-1 block text-sm font-medium text-gray-300">Press (kg)</label>
							<input
								id="press"
								type="number"
								min="0"
								step="0.5"
								bind:value={pressKg}
								placeholder="e.g. 60"
								class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
							/>
						</div>
						<div>
							<label for="dl" class="mb-1 block text-sm font-medium text-gray-300">Deadlift (kg)</label>
							<input
								id="dl"
								type="number"
								min="0"
								step="0.5"
								bind:value={deadliftKg}
								placeholder="e.g. 180"
								class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
							/>
						</div>
					</div>
				{/if}

				<!-- Murph attendance -->
				{#if needsAttended}
					<label class="flex items-center gap-3 text-sm text-gray-300">
						<input
							type="checkbox"
							bind:checked={attended}
							class="h-4 w-4 rounded border-gray-600 bg-gray-800 text-blue-500 focus:ring-blue-500"
						/>
						Attended Murph (awards 1 base point even without a time)
					</label>
				{/if}

				<!-- Submit -->
				<button
					type="submit"
					disabled={submitting}
					class="w-full rounded-lg bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow transition hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50"
				>
					{submitting ? 'Saving…' : 'Calculate & Save Score'}
				</button>
			</form>
		</div>
	</main>
</div>
