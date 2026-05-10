<script lang="ts">
	import { goto } from '$app/navigation';
	import { signOut } from 'firebase/auth';
	import { auth } from '$lib/firebase/firebase';
	import { authStore, seasonStore, refreshSeason } from '$lib/stores/authStore';
	import { getAllAthletes, startNewSeason, type AthleteRecord } from '$lib/firebase/db';
	import { BeltLevel } from '$lib/types/belts';

	// ─── Auth state ─────────────────────────────────────────────────────────
	let email = $state('');

	authStore.subscribe((state) => {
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
	let athletes = $state<AthleteRecord[]>([]);

	// ─── Season reset state ─────────────────────────────────────────────────
	let newSeasonInput = $state('');
	let resetting = $state(false);
	let resetError = $state('');
	let resetSuccess = $state('');

	// ─── Search & Sort ──────────────────────────────────────────────────────
	let searchQuery = $state('');
	let sortAsc = $state(false); // false = highest first

	let filteredAthletes = $derived(() => {
		const q = searchQuery.toLowerCase().trim();
		let list = athletes;

		if (q) {
			list = list.filter(
				(a) =>
					a.displayName.toLowerCase().includes(q) ||
					a.email.toLowerCase().includes(q)
			);
		}

		// Sort by points
		return [...list].sort((a, b) =>
			sortAsc ? a.totalPoints - b.totalPoints : b.totalPoints - a.totalPoints
		);
	});

	// ─── Load on mount ──────────────────────────────────────────────────────
	loadAthletes();

	async function loadAthletes() {
		loading = true;
		fetchError = '';
		try {
			athletes = await getAllAthletes();
		} catch (err: any) {
			fetchError = err.message ?? 'Failed to load athletes.';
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

	function toggleSort() {
		sortAsc = !sortAsc;
	}

	async function handleStartNewSeason() {
		const trimmed = newSeasonInput.trim();
		if (!trimmed) {
			resetError = 'Please enter a season ID.';
			return;
		}

		const confirmed = confirm(
			`⚠️ START NEW SEASON: "${trimmed}"\n\n` +
			`This will:\n` +
			`• Reset ALL athlete points to 0\n` +
			`• Reset ALL athlete belts to None\n` +
			`• Set the active season to "${trimmed}"\n\n` +
			`Historical scores will be preserved under the previous season.\n\n` +
			`Are you absolutely sure?`
		);

		if (!confirmed) return;

		resetting = true;
		resetError = '';
		resetSuccess = '';

		try {
			await startNewSeason(trimmed);
			await refreshSeason();
			resetSuccess = `Season "${trimmed}" is now active. All athlete points have been reset.`;
			newSeasonInput = '';
			// Reload the athlete roster to reflect zeroed points
			await loadAthletes();
		} catch (err: any) {
			resetError = err.message ?? 'Failed to start new season.';
		} finally {
			resetting = false;
		}
	}
</script>

<svelte:head>
	<title>Coach Dashboard — CrossFit Thao Dien</title>
</svelte:head>

<div class="min-h-screen bg-gray-950 text-white">
	<!-- Top bar -->
	<header class="border-b border-gray-800 bg-gray-900">
		<div class="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
			<div class="flex items-center gap-3">
				<h1 class="text-lg font-bold tracking-tight">CrossFit Thao Dien</h1>
				<span class="rounded-full bg-amber-600/20 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
					Coach
				</span>
			</div>
			<div class="flex items-center gap-4">
				<span class="hidden text-sm text-gray-400 sm:inline">{email}</span>
				<button
					onclick={handleSignOut}
					class="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-900"
				>
					Sign Out
				</button>
			</div>
		</div>
	</header>

	<main class="mx-auto max-w-6xl px-4 py-10">
		<!-- Page heading -->
		<div class="mb-8">
			<h2 class="text-2xl font-bold">Athlete Roster</h2>
			<p class="mt-1 text-gray-400">Monitor progress and belt status for all athletes.</p>
		</div>

		<!-- Loading -->
		{#if loading}
			<div class="flex flex-col items-center justify-center py-20">
				<div class="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
				<p class="mt-4 text-sm text-gray-400">Loading athlete roster…</p>
			</div>
		{:else if fetchError}
			<div class="rounded-xl bg-red-900/40 p-6 text-center">
				<p class="text-red-300">{fetchError}</p>
				<button
					onclick={loadAthletes}
					class="mt-3 rounded-lg bg-red-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-red-700"
				>
					Retry
				</button>
			</div>
		{:else}
			<!-- Search + stats bar -->
			<div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div class="relative flex-1 sm:max-w-sm">
					<svg class="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
						<path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
					</svg>
					<input
						type="text"
						bind:value={searchQuery}
						placeholder="Search by name or email…"
						class="w-full rounded-lg border border-gray-700 bg-gray-800 py-2.5 pl-10 pr-4 text-sm text-white placeholder-gray-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
					/>
				</div>
				<p class="text-sm text-gray-500">
					{filteredAthletes().length} athlete{filteredAthletes().length !== 1 ? 's' : ''}
				</p>
			</div>

			<!-- ─── Admin Actions ───────────────────────────────────────── -->
			<div class="mb-8 rounded-2xl bg-gray-900 p-8 shadow-xl">
				<h3 class="mb-1 text-lg font-bold">Season Management</h3>
				<p class="mb-4 text-sm text-gray-400">
					Current season: <span class="font-semibold text-white">{seasonId.replace(/_/g, ' ')}</span>
				</p>

				{#if resetSuccess}
					<div class="mb-4 rounded-lg bg-green-900/40 p-4 text-center text-sm text-green-300">
						{resetSuccess}
					</div>
				{/if}

				{#if resetError}
					<div class="mb-4 rounded-lg bg-red-900/50 p-4 text-center text-sm text-red-300">
						{resetError}
					</div>
				{/if}

				<div class="flex flex-col gap-3 sm:flex-row sm:items-end">
					<div class="flex-1">
						<label for="new-season" class="mb-1 block text-sm font-medium text-gray-300">
							New Season ID
						</label>
						<input
							id="new-season"
							type="text"
							bind:value={newSeasonInput}
							placeholder="e.g. 2026_season_2"
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
						/>
					</div>
					<button
						onclick={handleStartNewSeason}
						disabled={resetting}
						class="rounded-lg bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50"
					>
						{resetting ? 'Resetting…' : 'Start New Season'}
					</button>
				</div>

				<p class="mt-3 text-xs text-gray-500">
					⚠️ This will reset all athlete points to 0. Historical scores are preserved under the previous season ID.
				</p>
			</div>

			{#if athletes.length === 0}
				<!-- No athletes at all -->
				<div class="rounded-2xl bg-gray-900 p-12 text-center shadow-xl">
					<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gray-800">
						<svg class="h-8 w-8 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
							<path stroke-linecap="round" stroke-linejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
						</svg>
					</div>
					<p class="text-gray-400">No athletes registered yet.</p>
					<p class="mt-1 text-sm text-gray-500">Athletes will appear here once they sign in and log their first score.</p>
				</div>
			<!-- ─── Admin Actions ───────────────────────────────────────── -->
			<div class="mb-8 rounded-2xl bg-gray-900 p-8 shadow-xl">
				<h3 class="mb-1 text-lg font-bold">Admin Actions</h3>
				<p class="mb-4 text-sm text-gray-400">
					Current season: <span class="font-semibold text-white">{seasonId.replace(/_/g, ' ')}</span>
				</p>

				{#if resetSuccess}
					<div class="mb-4 rounded-lg bg-green-900/40 p-4 text-center text-sm text-green-300">
						{resetSuccess}
					</div>
				{/if}

				{#if resetError}
					<div class="mb-4 rounded-lg bg-red-900/50 p-4 text-center text-sm text-red-300">
						{resetError}
					</div>
				{/if}

				<div class="flex flex-col gap-3 sm:flex-row sm:items-end">
					<div class="flex-1">
						<label for="new-season" class="mb-1 block text-sm font-medium text-gray-300">
							New Season ID
						</label>
						<input
							id="new-season"
							type="text"
							bind:value={newSeasonInput}
							placeholder="e.g. 2026_season_2"
							class="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
						/>
					</div>
					<button
						onclick={handleStartNewSeason}
						disabled={resetting}
						class="rounded-lg bg-amber-600 px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:ring-offset-2 focus:ring-offset-gray-900 disabled:opacity-50"
					>
						{resetting ? 'Resetting…' : 'Start New Season'}
					</button>
				</div>

				<p class="mt-3 text-xs text-gray-500">
					⚠️ This will reset all athlete points to 0. Historical scores are preserved under the previous season ID.
				</p>
			</div>

			{:else if filteredAthletes().length === 0}
				<!-- Search returned nothing -->
				<div class="rounded-2xl bg-gray-900 p-12 text-center shadow-xl">
					<p class="text-gray-400">No athletes match "<span class="text-white">{searchQuery}</span>"</p>
					<button
						onclick={() => (searchQuery = '')}
						class="mt-3 text-sm text-blue-400 hover:text-blue-300"
					>
						Clear search
					</button>
				</div>
			{:else}
				<!-- Desktop table -->
				<div class="hidden overflow-hidden rounded-2xl bg-gray-900 shadow-xl sm:block">
					<table class="w-full text-left text-sm">
						<thead>
							<tr class="border-b border-gray-800 text-xs uppercase tracking-wider text-gray-500">
								<th class="px-6 py-4">#</th>
								<th class="px-6 py-4">Athlete</th>
								<th class="px-6 py-4">Current Belt</th>
								<th class="px-6 py-4">
									<button
										onclick={toggleSort}
										class="flex items-center gap-1 uppercase tracking-wider hover:text-gray-300"
									>
										Total Points
										<svg class="h-3 w-3 transition-transform {sortAsc ? 'rotate-180' : ''}" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="3">
											<path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
										</svg>
									</button>
								</th>
							</tr>
						</thead>
						<tbody>
							{#each filteredAthletes() as athlete, i}
								<tr class="border-b border-gray-800/50 transition hover:bg-gray-800/30">
									<td class="px-6 py-4 text-gray-500">{i + 1}</td>
									<td class="px-6 py-4">
										<div>
											<p class="font-medium">{athlete.displayName || 'Unnamed'}</p>
											<p class="text-xs text-gray-500">{athlete.email}</p>
										</div>
									</td>
									<td class="px-6 py-4">
										<span class="inline-block rounded-full px-3 py-1 text-xs font-bold {beltBadgeClass(athlete.currentOverallBelt)}">
											{athlete.currentOverallBelt}
										</span>
									</td>
									<td class="px-6 py-4 font-semibold">{athlete.totalPoints}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>

				<!-- Mobile cards -->
				<div class="space-y-3 sm:hidden">
					{#each filteredAthletes() as athlete, i}
						<div class="rounded-xl bg-gray-900 p-4 shadow-lg">
							<div class="flex items-start justify-between">
								<div class="flex items-center gap-3">
									<span class="flex h-8 w-8 items-center justify-center rounded-full bg-gray-800 text-xs font-bold text-gray-400">
										{i + 1}
									</span>
									<div>
										<p class="font-medium">{athlete.displayName || 'Unnamed'}</p>
										<p class="text-xs text-gray-500">{athlete.email}</p>
									</div>
								</div>
								<span class="rounded-full px-3 py-1 text-xs font-bold {beltBadgeClass(athlete.currentOverallBelt)}">
									{athlete.currentOverallBelt}
								</span>
							</div>
							<div class="mt-3 flex items-center justify-between border-t border-gray-800 pt-3">
								<span class="text-xs text-gray-500">Total Points</span>
								<span class="font-semibold">{athlete.totalPoints}</span>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		{/if}
	</main>
</div>
