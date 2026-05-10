<script lang="ts">
	import { goto } from '$app/navigation';
	import { signOut } from 'firebase/auth';
	import { auth } from '$lib/firebase/firebase';
	import { authStore, seasonStore } from '$lib/stores/authStore';
	import { getUserProfile, getUserScores, getUserRole, type UserProfile, type ScoreRecord } from '$lib/firebase/db';
	import { BeltLevel, WodName } from '$lib/types/belts';
	import type { User } from 'firebase/auth';

	// ─── Auth state ─────────────────────────────────────────────────────────
	let displayName = $state('');
	let email = $state('');
	let uid = $state('');

	authStore.subscribe((state) => {
		displayName = state.user?.displayName ?? '';
		email = state.email ?? '';
		uid = state.uid ?? '';
	});

	let greeting = $derived(displayName || email || 'Athlete');

	// ─── Season state ───────────────────────────────────────────────────────
	let seasonId = $state('2026_season_1');

	seasonStore.subscribe((state) => {
		seasonId = state.seasonId;
	});

	// ─── Dashboard data ─────────────────────────────────────────────────────
	let loading = $state(true);
	let fetchError = $state('');
	let profile = $state<UserProfile>({ totalPoints: 0, currentOverallBelt: 'None', lastUpdated: null });
	let scores = $state<ScoreRecord[]>([]);

	let isCoach = $state(false);

	// Count unique WODs completed
	let wodsCompleted = $derived(new Set(scores.map((s) => s.wodName)).size);
	const TOTAL_WODS = Object.values(WodName).length; // 9

	// Fetch data when uid becomes available
	$effect(() => {
		if (!uid) return;
		loadDashboard(uid);
	});

	async function loadDashboard(userId: string) {
		loading = true;
		fetchError = '';
		try {
			const [p, s, role] = await Promise.all([
				getUserProfile(userId),
				getUserScores(userId, seasonId),
				getUserRole(userId)
			]);
			profile = p;
			scores = s;
			isCoach = role === 'coach';
		} catch (err: any) {
			fetchError = err.message ?? 'Failed to load dashboard data.';
		} finally {
			loading = false;
		}
	}

	async function handleSignOut() {
		await signOut(auth);
		await goto('/');
	}

	// ─── Belt colour utilities ──────────────────────────────────────────────

	function beltAccentClass(belt: string): string {
		switch (belt) {
			case BeltLevel.Black: return 'border-gray-500 text-white';
			case BeltLevel.Red: return 'border-red-500 text-red-400';
			case BeltLevel.Blue: return 'border-blue-500 text-blue-400';
			case BeltLevel.Yellow: return 'border-yellow-400 text-yellow-300';
			case BeltLevel.White: return 'border-white text-white';
			default: return 'border-gray-700 text-gray-500';
		}
	}

	function beltBadgeClass(belt: string): string {
		switch (belt) {
			case BeltLevel.Black: return 'bg-gray-800 text-white ring-1 ring-gray-600';
			case BeltLevel.Red: return 'bg-red-600 text-white';
			case BeltLevel.Blue: return 'bg-blue-500 text-white';
			case BeltLevel.Yellow: return 'bg-yellow-400 text-gray-900';
			case BeltLevel.White: return 'bg-white text-gray-900';
			default: return 'bg-gray-700 text-gray-400';
		}
	}

	function beltGlowClass(belt: string): string {
		switch (belt) {
			case BeltLevel.Black: return 'shadow-gray-700/30';
			case BeltLevel.Red: return 'shadow-red-600/30';
			case BeltLevel.Blue: return 'shadow-blue-500/30';
			case BeltLevel.Yellow: return 'shadow-yellow-400/30';
			case BeltLevel.White: return 'shadow-white/20';
			default: return '';
		}
	}

	function formatDate(date: Date | null): string {
		if (!date) return '—';
		return date.toLocaleDateString('en-GB', {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		});
	}
</script>

<svelte:head>
	<title>Dashboard — CrossFit Thao Dien</title>
</svelte:head>

<div class="min-h-screen bg-gray-950 text-white">
	<!-- Top bar -->
	<header class="border-b border-gray-800 bg-gray-900">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
			<h1 class="text-lg font-bold tracking-tight">CrossFit Thao Dien</h1>
			<div class="flex items-center gap-3">
				<a
					href="/leaderboard"
					class="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-700 hover:text-white"
				>
					Leaderboard
				</a>
				{#if isCoach}
					<a
						href="/coach"
						class="rounded-lg bg-amber-600/20 px-4 py-2 text-sm font-medium text-amber-400 transition hover:bg-amber-600/30"
					>
						Coach View
					</a>
				{/if}
				<button
					onclick={handleSignOut}
					class="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-900"
				>
					Sign Out
				</button>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-5xl px-4 py-10">
		<!-- Loading state -->
		{#if loading}
			<div class="flex flex-col items-center justify-center py-20">
				<div class="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
				<p class="mt-4 text-sm text-gray-400">Loading your dashboard…</p>
			</div>
		{:else if fetchError}
			<div class="rounded-xl bg-red-900/40 p-6 text-center">
				<p class="text-red-300">{fetchError}</p>
				<button
					onclick={() => loadDashboard(uid)}
					class="mt-3 rounded-lg bg-red-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
				>
					Retry
				</button>
			</div>
		{:else}
			<!-- Welcome -->
			<div class="mb-8">
				<h2 class="text-2xl font-bold">Welcome, {greeting}!</h2>
				<p class="mt-1 text-gray-400">{seasonId.replace(/_/g, ' ')} · Track your progress and earn your belt.</p>
			</div>

			<!-- Belt Status Card -->
			<div class="mb-8 rounded-2xl border-l-4 bg-gray-900 p-8 shadow-xl {beltAccentClass(profile.currentOverallBelt)} {beltGlowClass(profile.currentOverallBelt)}">
				<div class="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
					<!-- Belt badge -->
					<div class="flex flex-col items-center">
						<div class="flex h-20 w-20 items-center justify-center rounded-full {beltBadgeClass(profile.currentOverallBelt)} text-lg font-black shadow-lg">
							{#if profile.currentOverallBelt === 'None'}
								—
							{:else}
								{profile.currentOverallBelt.charAt(0)}
							{/if}
						</div>
						<span class="mt-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
							Overall Belt
						</span>
					</div>

					<!-- Stats -->
					<div class="flex-1">
						<p class="text-3xl font-extrabold {beltAccentClass(profile.currentOverallBelt)}">
							{profile.currentOverallBelt === 'None' ? 'No Belt Yet' : `${profile.currentOverallBelt} Belt`}
						</p>
						<div class="mt-4 grid gap-4 sm:grid-cols-3">
							<div class="rounded-xl bg-gray-800 p-4 text-center">
								<p class="text-sm font-medium text-gray-400">Total Points</p>
								<p class="mt-1 text-2xl font-bold">{profile.totalPoints}</p>
							</div>
							<div class="rounded-xl bg-gray-800 p-4 text-center">
								<p class="text-sm font-medium text-gray-400">WODs Completed</p>
								<p class="mt-1 text-2xl font-bold">{wodsCompleted} / {TOTAL_WODS}</p>
							</div>
							<div class="rounded-xl bg-gray-800 p-4 text-center">
								<p class="text-sm font-medium text-gray-400">Max Possible</p>
								<p class="mt-1 text-2xl font-bold">
									{profile.totalPoints} / {TOTAL_WODS * 5}
								</p>
							</div>
						</div>
					</div>
				</div>

				<div class="mt-6 flex justify-center sm:justify-start">
					<a
						href="/log-score"
						class="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900"
					>
						Log a Score
					</a>
				</div>
			</div>

			<!-- Recent Scores -->
			<div class="rounded-2xl bg-gray-900 p-8 shadow-xl">
				<h3 class="mb-4 text-lg font-bold">Recent Scores</h3>

				{#if scores.length === 0}
					<!-- Empty state -->
					<div class="py-12 text-center">
						<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-800">
							<svg class="h-8 w-8 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
								<path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
							</svg>
						</div>
						<p class="text-gray-400">No scores logged yet this season.</p>
						<p class="mt-1 text-sm text-gray-500">Complete your first workout to start earning belts!</p>
						<a
							href="/log-score"
							class="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-blue-500"
						>
							Log Your First Score
						</a>
					</div>
				{:else}
					<!-- Desktop table -->
					<div class="hidden overflow-x-auto sm:block">
						<table class="w-full text-left text-sm">
							<thead>
								<tr class="border-b border-gray-800 text-xs uppercase tracking-wider text-gray-500">
									<th class="px-4 py-3">Date</th>
									<th class="px-4 py-3">WOD</th>
									<th class="px-4 py-3">Score</th>
									<th class="px-4 py-3">Scale</th>
									<th class="px-4 py-3">Belt</th>
									<th class="px-4 py-3 text-right">Points</th>
								</tr>
							</thead>
							<tbody>
								{#each scores as score}
									<tr class="border-b border-gray-800/50 transition hover:bg-gray-800/30">
										<td class="px-4 py-3 text-gray-400">{formatDate(score.dateRecorded)}</td>
										<td class="px-4 py-3 font-medium">{score.wodName}</td>
										<td class="px-4 py-3 text-gray-300">{score.rawScore}</td>
										<td class="px-4 py-3">
											<span class="rounded-full px-2 py-0.5 text-xs font-medium {score.scaleUsed === 'Rx' ? 'bg-green-900/50 text-green-300' : 'bg-gray-800 text-gray-400'}">
												{score.scaleUsed}
											</span>
										</td>
										<td class="px-4 py-3">
											<span class="rounded-full px-3 py-0.5 text-xs font-bold {beltBadgeClass(score.beltEarned)}">
												{score.beltEarned}
											</span>
										</td>
										<td class="px-4 py-3 text-right font-semibold">+{score.pointsAwarded}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>

					<!-- Mobile cards -->
					<div class="space-y-3 sm:hidden">
						{#each scores as score}
							<div class="rounded-xl bg-gray-800 p-4">
								<div class="flex items-center justify-between">
									<span class="font-medium">{score.wodName}</span>
									<span class="rounded-full px-3 py-0.5 text-xs font-bold {beltBadgeClass(score.beltEarned)}">
										{score.beltEarned}
									</span>
								</div>
								<div class="mt-2 flex items-center justify-between text-sm text-gray-400">
									<span>{score.rawScore}</span>
									<span class="rounded-full px-2 py-0.5 text-xs font-medium {score.scaleUsed === 'Rx' ? 'bg-green-900/50 text-green-300' : 'bg-gray-700 text-gray-400'}">
										{score.scaleUsed}
									</span>
								</div>
								<div class="mt-2 flex items-center justify-between text-xs text-gray-500">
									<span>{formatDate(score.dateRecorded)}</span>
									<span class="font-semibold text-gray-300">+{score.pointsAwarded} pts</span>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</main>
</div>
