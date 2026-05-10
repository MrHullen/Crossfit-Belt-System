<script lang="ts">
	import { goto } from '$app/navigation';
	import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
	import { auth } from '$lib/firebase/firebase';
	import { authStore, refreshSeason } from '$lib/stores/authStore';
	import { ensureUserDoc } from '$lib/firebase/db';
	import type { User } from 'firebase/auth';

	let error = $state('');
	let signingIn = $state(false);
	let authLoading = $state(true);
	let authUser = $state<User | null>(null);

	authStore.subscribe((state) => {
		authLoading = state.loading;
		authUser = state.user;
	});

	// If already authenticated, redirect immediately
	$effect(() => {
		if (!authLoading && authUser) {
			goto('/dashboard');
		}
	});

	async function signInWithGoogle() {
		signingIn = true;
		error = '';
		try {
			const provider = new GoogleAuthProvider();
			const result = await signInWithPopup(auth, provider);
			const user = result.user;
			await ensureUserDoc(user.uid, user.displayName ?? '', user.email ?? '');
			await refreshSeason();
			await goto('/dashboard');
		} catch (err: any) {
			error = err.message ?? 'An error occurred during sign in.';
		} finally {
			signingIn = false;
		}
	}
</script>

<svelte:head>
	<title>CrossFit Thao Dien — Belt Ranking System</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-gray-950 px-4">
	<div class="w-full max-w-md space-y-8 rounded-2xl bg-gray-900 p-8 shadow-2xl">
		<!-- Logo / Title -->
		<div class="text-center">
			<h1 class="text-3xl font-extrabold tracking-tight text-white">
				CrossFit Thao Dien
			</h1>
			<p class="mt-2 text-sm text-gray-400">Belt Ranking System</p>
		</div>

		<!-- Decorative belt colours -->
		<div class="flex justify-center gap-2">
			<span class="h-2 w-8 rounded-full bg-white"></span>
			<span class="h-2 w-8 rounded-full bg-yellow-400"></span>
			<span class="h-2 w-8 rounded-full bg-blue-500"></span>
			<span class="h-2 w-8 rounded-full bg-red-600"></span>
			<span class="h-2 w-8 rounded-full bg-gray-800 ring-1 ring-gray-600"></span>
		</div>

		<!-- Loading state -->
		{#if authLoading}
			<div class="flex justify-center py-8">
				<div class="h-8 w-8 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
			</div>
		{:else}
			<!-- Sign-in button -->
			<button
				onclick={signInWithGoogle}
				disabled={signingIn}
				class="flex w-full items-center justify-center gap-3 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-gray-900 shadow transition hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-gray-950 disabled:opacity-50"
			>
				<!-- Google icon -->
				<svg class="h-5 w-5" viewBox="0 0 24 24">
					<path
						d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
						fill="#4285F4"
					/>
					<path
						d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
						fill="#34A853"
					/>
					<path
						d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
						fill="#FBBC05"
					/>
					<path
						d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
						fill="#EA4335"
					/>
				</svg>
				{signingIn ? 'Signing in…' : 'Sign in with Google'}
			</button>

			{#if error}
				<p class="rounded-md bg-red-900/50 p-3 text-center text-sm text-red-300">{error}</p>
			{/if}
		{/if}
	</div>
</div>
