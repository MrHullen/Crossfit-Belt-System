<script lang="ts">
	import { goto } from '$app/navigation';
	import { authStore } from '$lib/stores/authStore';
	import { getUserRole } from '$lib/firebase/db';
	import type { User } from 'firebase/auth';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	let authLoading = $state(true);
	let authUser = $state<User | null>(null);
	let uid = $state('');
	let roleChecked = $state(false);
	let isCoach = $state(false);

	authStore.subscribe((state) => {
		authLoading = state.loading;
		authUser = state.user;
		uid = state.uid ?? '';
	});

	$effect(() => {
		if (authLoading) return;

		// Not logged in → send to login
		if (!authUser) {
			goto('/');
			return;
		}

		// Check role
		if (uid && !roleChecked) {
			checkRole(uid);
		}
	});

	async function checkRole(userId: string) {
		try {
			const role = await getUserRole(userId);
			isCoach = role === 'coach';
			if (!isCoach) {
				// Athletes get sent to their dashboard
				goto('/dashboard');
			}
		} catch {
			goto('/dashboard');
		} finally {
			roleChecked = true;
		}
	}
</script>

{#if authLoading || !roleChecked}
	<div class="flex min-h-screen items-center justify-center bg-gray-950">
		<div class="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
	</div>
{:else if isCoach}
	{@render children()}
{/if}
