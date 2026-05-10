import { readable } from 'svelte/store';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '$lib/firebase/firebase';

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
