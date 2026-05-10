<script lang="ts">
	import { goto } from '$app/navigation';
	import { signOut } from 'firebase/auth';
	import { auth } from '$lib/firebase/firebase';
	import { authStore, seasonStore } from '$lib/stores/authStore';
	import { getLeaderboard, type LeaderboardEntry } from '$lib/firebase/db';
	import { BeltLevel } from '$lib/types/belts';

	// ─── Auth state ─────────────────────────────────────────────────────────
	let uid = $state('');
	let email = $state('');

	authStore.subscribe((state) => {
		uid = state.uid ?? '';
		email = state.email ?? '';
	});

	// ─── Season state ───────────────────────────────────────────────────────
	let seasonId = $state('2026_season_1');

	seasonStore.subscribe((state) => {
		seasonId = state.seasonId;
	});

	// ─── Data state ─────────────────────────────────────────────────────────
	let loading = $state(true);
	let fetchError = $state('');
	let entries = $state<LeaderboardEntry[]>([]);

	let top3 = $derived(entries.slice(0, 3));
	let rest = $derived(entries.slice(3));

	// ─── Load on mount ──────────────────────────────────────────────────────
	loadLeaderboard();

	async function loadLeaderboard() {
		loading = true;
		fetchError = '';
		try {
			entries = await getLeaderboard();
		} catch (err: any) {
			fetchError = err.message ?? 'Failed to load leaderboard.';
		} finally {
			loading = false;
		}
	}

	async function handleSignOut() {
		await signOut(auth);
		await goto('/');
	}

	// ─── Belt utilities ─────────────────────────────────────────────────────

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

	// ─── Podium utilities ───────────────────────────────────────────────────

	function podiumAccent(rank: number): string {
		switch (rank) {
			case 0: return 'from-yellow-500/20 to-yellow-600/5 border-yellow-500/50 ring-yellow-500/30';
			case 1: return 'from-gray-300/15 to-gray-400/5 border-gray-400/40 ring-gray-400/20';
			case 2: return 'from-amber-700/15 to-amber-800/5 border-amber-600/40 ring-amber-600/20';
			default: return 'from-gray-800/20 to-gray-900/5 border-gray-700 ring-gray-700/20';
		}
	}

	function podiumMedal(rank: number): string {
		switch (rank) {
			case 0: return '🥇';
			case 1: return '🥈';
			case 2: return '🥉';
			default: return '';
		}
	}

	function podiumTextAccent(rank: number): string {
		switch (rank) {
			case 0: return 'text-yellow-400';
			case 1: return 'text-gray-300';
			case 2: return 'text-amber-500';
			default: return 'text-gray-400';
		}
	}

	function isCurrentUser(entryUid: string): boolean {
		return entryUid === uid;
	}
</script>

<svelte:head>
	<title>Leaderboard — CrossFit Thao Dien</title>
</svelte:head>

<div class="min-h-screen bg-gray-950 text-white">
	<!-- Top bar -->
	<header class="border-b border-gray-800 bg-gray-900">
		<div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
			<div class="flex items-center gap-4">
				<h1 class="text-lg font-bold tracking-tight">CrossFit Thao Dien</h1>
			</div>
			<div class="flex items-center gap-3">
				<a
					href="/dashboard"
					class="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-700 hover:text-white"
				>
					Dashboard
				</a>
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
		<!-- Page heading -->
		<div class="mb-8 text-center">
			<h2 class="text-3xl font-extrabold">Leaderboard</h2>
			<p class="mt-2 text-gray-400">{seasonId.replace(/_/g, ' ')} · Top athletes ranked by total points</p>
		</div>

		<!-- Loading -->
		{#if loading}
			<div class="flex flex-col items-center justify-center py-20">
				<div class="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
				<p class="mt-4 text-sm text-gray-400">Loading leaderboard…</p>
			</div>
		{:else if fetchError}
			<div class="rounded-xl bg-red-900/40 p-6 text-center">
				<p class="text-red-300">{fetchError}</p>
				<button
					onclick={loadLeaderboard}
					class="mt-3 rounded-lg bg-red-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
				>
					Retry
				</button>
			</div>
		{:else if entries.length === 0}
			<!-- Empty state -->
			<div class="rounded-2xl bg-gray-900 p-12 text-center shadow-xl">
				<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-800">
					<svg class="h-8 w-8 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
						<path stroke-linecap="round" stroke-linejoin="round" d="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-4.5A3.375 3.375 0 0012.75 10.5h-1.5A3.375 3.375 0 007.5 14.25v4.5m9-9V6a3.375 3.375 0 00-3.375-3.375h-1.25A3.375 3.375 0 007.5 6v3.75" />
					</svg>
				</div>
				<p class="text-gray-400">No athletes on the leaderboard yet.</p>
				<p class="mt-1 text-sm text-gray-500">Be the first to log a score!</p>
				<a
					href="/log-score"
					class="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-blue-500"
				>
					Log a Score
				</a>
			</div>
		{:else}
			<!-- ─── Podium: Top 3 ──────────────────────────────────────── -->
			{#if top3.length > 0}
				<div class="mb-10 grid gap-4 sm:grid-cols-3">
					<!-- Reorder for visual: 2nd, 1st, 3rd on desktop -->
					{#each [1, 0, 2] as podiumIndex}
						{#if top3[podiumIndex]}
							{@const athlete = top3[podiumIndex]}
							{@const isMe = isCurrentUser(athlete.uid)}
							<div
								class="relative rounded-2xl border bg-gradient-to-b p-6 text-center shadow-lg transition {podiumAccent(podiumIndex)} {podiumIndex === 0 ? 'sm:order-2 sm:-mt-4 sm:scale-105' : podiumIndex === 1 ? 'sm:order-1' : 'sm:order-3'} {isMe ? 'ring-2' : ''}"
							>
								<!-- Medal -->
								<div class="mb-2 text-4xl">{podiumMedal(podiumIndex)}</div>

								<!-- Rank -->
								<p class="text-xs font-semibold uppercase tracking-widest {podiumTextAccent(podiumIndex)}">
									{podiumIndex === 0 ? '1st Place' : podiumIndex === 1 ? '2nd Place' : '3rd Place'}
								</p>

								<!-- Name -->
								<p class="mt-2 text-lg font-bold {isMe ? 'text-blue-400' : 'text-white'}">
									{athlete.displayName || 'Unnamed'}
									{#if isMe}
										<span class="ml-1 text-xs text-blue-400">(You)</span>
									{/if}
								</p>

								<!-- Belt badge -->
								<div class="mt-3 flex justify-center">
									<span class="rounded-full px-3 py-1 text-xs font-bold {beltBadgeClass(athlete.currentOverallBelt)}">
										{athlete.currentOverallBelt}
									</span>
								</div>

								<!-- Points -->
								<p class="mt-3 text-2xl font-extrabold {podiumTextAccent(podiumIndex)}">
									{athlete.totalPoints}
								</p>
								<p class="text-xs text-gray-500">points</p>
							</div>
						{/if}
					{/each}
				</div>
			{/if}

			<!-- ─── Rest of the leaderboard ────────────────────────────── -->
			{#if rest.length > 0}
				<div class="rounded-2xl bg-gray-900 shadow-xl">
					<!-- Desktop table -->
					<div class="hidden overflow-hidden sm:block">
						<table class="w-full text-left text-sm">
							<thead>
								<tr class="border-b border-gray-800 text-xs uppercase tracking-wider text-gray-500">
									<th class="px-6 py-4">Rank</th>
									<th class="px-6 py-4">Athlete</th>
									<th class="px-6 py-4">Belt</th>
									<th class="px-6 py-4 text-right">Points</th>
								</tr>
							</thead>
							<tbody>
								{#each rest as athlete, i}
									{@const rank = i + 4}
									{@const isMe = isCurrentUser(athlete.uid)}
									<tr class="border-b border-gray-800/50 transition {isMe ? 'bg-blue-900/20 hover:bg-blue-900/30' : 'hover:bg-gray-800/30'}">
										<td class="px-6 py-4 font-medium text-gray-500">{rank}</td>
										<td class="px-6 py-4">
											<div class="flex items-center gap-2">
												<span class="font-medium {isMe ? 'text-blue-400' : 'text-white'}">
													{athlete.displayName || 'Unnamed'}
												</span>
												{#if isMe}
													<span class="rounded-full bg-blue-900/50 px-2 py-0.5 text-[10px] font-semibold text-blue-400">
														YOU
													</span>
												{/if}
											</div>
										</td>
										<td class="px-6 py-4">
											<span class="inline-block rounded-full px-3 py-1 text-xs font-bold {beltBadgeClass(athlete.currentOverallBelt)}">
												{athlete.currentOverallBelt}
											</span>
										</td>
										<td class="px-6 py-4 text-right font-semibold">{athlete.totalPoints}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>

					<!-- Mobile cards -->
					<div class="space-y-px sm:hidden">
						{#each rest as athlete, i}
							{@const rank = i + 4}
							{@const isMe = isCurrentUser(athlete.uid)}
							<div class="flex items-center gap-4 px-4 py-3 {isMe ? 'bg-blue-900/20' : ''}">
								<span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-800 text-xs font-bold text-gray-400">
									{rank}
								</span>
								<div class="min-w-0 flex-1">
									<p class="truncate font-medium {isMe ? 'text-blue-400' : 'text-white'}">
										{athlete.displayName || 'Unnamed'}
										{#if isMe}
											<span class="text-xs text-blue-400"> (You)</span>
										{/if}
									</p>
									<div class="mt-1 flex items-center gap-2">
										<span class="rounded-full px-2 py-0.5 text-[10px] font-bold {beltBadgeClass(athlete.currentOverallBelt)}">
											{athlete.currentOverallBelt}
										</span>
									</div>
								</div>
								<span class="shrink-0 font-semibold">{athlete.totalPoints}</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		{/if}
	</main>
</div>
