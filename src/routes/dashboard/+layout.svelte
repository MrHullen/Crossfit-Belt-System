<script lang="ts">
	import { goto } from '$app/navigation';
	import { authStore } from '$lib/stores/authStore';
	import type { User } from 'firebase/auth';
	import type { Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();

	let authLoading = $state(true);
	let authUser = $state<User | null>(null);

	authStore.subscribe((state) => {
		authLoading = state.loading;
		authUser = state.user;
	});

	// Redirect unauthenticated users to login
	$effect(() => {
		if (!authLoading && !authUser) {
			goto('/');
		}
	});
</script>

{#if authLoading}
	<div class="flex min-h-screen items-center justify-center bg-gray-950">
		<div class="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
	</div>
{:else if authUser}
	{@render children()}
{/if}
