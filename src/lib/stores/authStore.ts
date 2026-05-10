import { readable, writable } from 'svelte/store';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '$lib/firebase/firebase';
import { getCurrentSeasonId } from '$lib/firebase/db';

interface AuthState {
	user: User | null;
	loading: boolean;
	uid: string | null;
	email: string | null;
}

const initialState: AuthState = {
	user: null,
	loading: true,
	uid: null,
	email: null
};

export const authStore = readable<AuthState>(initialState, (set) => {
	const unsubscribe = onAuthStateChanged(auth, (user) => {
		if (user) {
			set({
				user,
				loading: false,
				uid: user.uid,
				email: user.email
			});
		} else {
			set({
				user: null,
				loading: false,
				uid: null,
				email: null
			});
		}
	});

	return unsubscribe;
});

// ─── Season Store ───────────────────────────────────────────────────────────

interface SeasonState {
	seasonId: string;
	loading: boolean;
}

const seasonInitial: SeasonState = {
	seasonId: '2026_season_1',
	loading: true
};

export const seasonStore = writable<SeasonState>(seasonInitial);

/** Fetch the current season from Firestore and update the store. */
export async function refreshSeason(): Promise<string> {
	seasonStore.update((s) => ({ ...s, loading: true }));
	const seasonId = await getCurrentSeasonId();
	seasonStore.set({ seasonId, loading: false });
	return seasonId;
}

// Kick off the initial fetch only on the client
if (typeof window !== 'undefined') {
	refreshSeason();
}
