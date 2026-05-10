<script lang="ts">
	import { goto } from '$app/navigation';
	import { signOut } from 'firebase/auth';
	import { auth } from '$lib/firebase/firebase';
	import { authStore } from '$lib/stores/authStore';
	import type { User } from 'firebase/auth';

	let displayName = $state('');
	let email = $state('');

	authStore.subscribe((state) => {
		displayName = state.user?.displayName ?? '';
		email = state.email ?? '';
	});

	let greeting = $derived(displayName || email || 'Athlete');

	async function handleSignOut() {
		await signOut(auth);
		await goto('/');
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
			<button
				onclick={handleSignOut}
				class="rounded-lg bg-gray-800 px-4 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-900"
			>
				Sign Out
			</button>
		</div>
	</header>

	<!-- Main content -->
	<main class="mx-auto max-w-5xl px-4 py-10">
		<div class="rounded-2xl bg-gray-900 p-8 shadow-xl">
			<h2 class="text-2xl font-bold">
				Welcome, {greeting}!
			</h2>
			<p class="mt-2 text-gray-400">
				Your belt ranking dashboard is ready. Log your workout scores to start earning belts.
			</p>

			<a
				href="/log-score"
				class="mt-4 inline-block rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-gray-900"
			>
				Log a Score
			</a>

			<!-- Placeholder stats -->
			<div class="mt-8 grid gap-4 sm:grid-cols-3">
				<div class="rounded-xl bg-gray-800 p-6 text-center">
					<p class="text-sm font-medium text-gray-400">Overall Belt</p>
					<p class="mt-1 text-2xl font-bold text-gray-500">—</p>
				</div>
				<div class="rounded-xl bg-gray-800 p-6 text-center">
					<p class="text-sm font-medium text-gray-400">Total Points</p>
					<p class="mt-1 text-2xl font-bold text-gray-500">0</p>
				</div>
				<div class="rounded-xl bg-gray-800 p-6 text-center">
					<p class="text-sm font-medium text-gray-400">WODs Completed</p>
					<p class="mt-1 text-2xl font-bold text-gray-500">0 / 9</p>
				</div>
			</div>
		</div>
	</main>
</div>
