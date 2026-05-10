<script lang="ts">
	import { goto } from '$app/navigation';
	import { authStore } from '$lib/stores/authStore';

	// Redirect unauthenticated users to login
	$: if (!$authStore.loading && !$authStore.user) {
		goto('/');
	}
</script>

{#if $authStore.loading}
	<div class="flex min-h-screen items-center justify-center bg-gray-950">
		<div class="h-10 w-10 animate-spin rounded-full border-4 border-gray-600 border-t-white"></div>
	</div>
{:else if $authStore.user}
	<slot />
{/if}
