import { computed, ref } from 'vue';
import { defineStore } from 'pinia';

export type UserRole = 'passenger' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  contact: string; // email or phone
  role: UserRole;
}

interface StoredAccount extends AuthUser {
  password: string;
}

export const useAuthStore = defineStore('auth', () => {
  const accounts = ref<StoredAccount[]>([
    {
      id: 'usr-passenger-1',
      name: 'Sophea Passenger',
      contact: 'passenger@kampotvan.kh',
      password: 'password123',
      role: 'passenger',
    },
    {
      id: 'usr-admin-1',
      name: 'Dispatch Admin',
      contact: 'admin@kampotvan.kh',
      password: 'password123',
      role: 'admin',
    },
  ]);

  const currentUser = ref<AuthUser | null>(null);

  const isAuthenticated = computed(() => currentUser.value !== null);
  const isAdmin = computed(() => currentUser.value?.role === 'admin');
  const isPassenger = computed(() => currentUser.value?.role === 'passenger');

  function login(contact: string, password: string, preferredRole?: UserRole): AuthUser {
    const normalizedContact = contact.trim().toLowerCase();
    const matched = accounts.value.find(
      (acc) =>
        acc.contact.toLowerCase() === normalizedContact &&
        acc.password === password &&
        (!preferredRole || acc.role === preferredRole)
    );

    if (!matched) {
      throw new Error('Invalid credentials or role. Try one of the demo accounts or register first.');
    }

    const sessionUser: AuthUser = {
      id: matched.id,
      name: matched.name,
      contact: matched.contact,
      role: matched.role,
    };
    currentUser.value = sessionUser;
    return sessionUser;
  }

  function register(params: {
    name: string;
    contact: string;
    password: string;
    role: UserRole;
  }): AuthUser {
    const cleanName = params.name.trim();
    const cleanContact = params.contact.trim();

    if (cleanName.length < 2) {
      throw new Error('Please enter your full name (at least 2 characters).');
    }
    if (cleanContact.length < 5) {
      throw new Error('Please enter a valid email or phone number.');
    }
    if (params.password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const exists = accounts.value.some(
      (acc) => acc.contact.toLowerCase() === cleanContact.toLowerCase()
    );
    if (exists) {
      throw new Error('An account with that email or phone already exists. Please log in.');
    }

    const newAccount: StoredAccount = {
      id: `usr-${Date.now()}`,
      name: cleanName,
      contact: cleanContact,
      password: params.password,
      role: params.role,
    };

    accounts.value.push(newAccount);

    const sessionUser: AuthUser = {
      id: newAccount.id,
      name: newAccount.name,
      contact: newAccount.contact,
      role: newAccount.role,
    };
    currentUser.value = sessionUser;
    return sessionUser;
  }

  function logout() {
    currentUser.value = null;
  }

  return {
    currentUser,
    isAuthenticated,
    isAdmin,
    isPassenger,
    login,
    register,
    logout,
  };
});