<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore, type UserRole } from '../stores/authStore';

const authStore = useAuthStore();
const router = useRouter();
const route = useRoute();

const mode = ref<'login' | 'register'>(
  route.query.tab === 'register' ? 'register' : 'login'
);
const role = ref<UserRole>('passenger');

watch(
  () => route.query.tab,
  (nextTab) => {
    if (nextTab === 'register' || nextTab === 'login') {
      mode.value = nextTab;
    }
  }
);

// Login fields
const loginContact = ref('');
const loginPassword = ref('');

// Register fields
const regName = ref('');
const regContact = ref('');
const regPassword = ref('');

const errorMsg = ref<string | null>(null);

function redirectAfterAuth(userRole: UserRole) {
  const redirectPath = typeof route.query.redirect === 'string' ? route.query.redirect : '';
  if (redirectPath) {
    router.push(redirectPath);
    return;
  }
  router.push(userRole === 'admin' ? '/operator' : '/');
}

function handleLoginSubmit() {
  errorMsg.value = null;
  try {
    const user = authStore.login(loginContact.value, loginPassword.value, role.value);
    redirectAfterAuth(user.role);
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Unable to log in.';
  }
}

function handleRegisterSubmit() {
  errorMsg.value = null;
  try {
    const user = authStore.register({
      name: regName.value,
      contact: regContact.value,
      password: regPassword.value,
      role: role.value,
    });
    redirectAfterAuth(user.role);
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Unable to register.';
  }
}

function fillDemo(demoRole: UserRole) {
  mode.value = 'login';
  role.value = demoRole;
  errorMsg.value = null;
  if (demoRole === 'admin') {
    loginContact.value = 'admin@kampotvan.kh';
    loginPassword.value = 'password123';
  } else {
    loginContact.value = 'passenger@kampotvan.kh';
    loginPassword.value = 'password123';
  }
}
</script>

<template>
  <section class="auth-wrapper">
    <div class="auth-card">
      <div class="auth-header">
        <p class="eyebrow">Kampot – Phnom Penh Minivan</p>
        <h1>{{ mode === 'login' ? 'Welcome Back' : 'Create Account' }}</h1>
        <p class="subtitle">
          {{
            mode === 'login'
              ? 'Sign in as a Passenger to book seats or as an Admin to manage schedules.'
              : 'Register a new account if you do not have one yet.'
          }}
        </p>
      </div>

      <!-- Mode Switch: Log In vs Register -->
      <div class="mode-tabs" role="tablist">
        <button
          type="button"
          class="mode-tab"
          :class="{ active: mode === 'login' }"
          @click="mode = 'login'; errorMsg = null"
        >
          Log In
        </button>
        <button
          type="button"
          class="mode-tab"
          :class="{ active: mode === 'register' }"
          @click="mode = 'register'; errorMsg = null"
        >
          Register
        </button>
      </div>

      <!-- Role Selector: Passenger or Admin -->
      <div class="role-group">
        <span class="role-label">Select Role</span>
        <div class="role-pills">
          <button
            type="button"
            class="role-pill"
            :class="{ selected: role === 'passenger' }"
            @click="role = 'passenger'"
          >
            Passenger
          </button>
          <button
            type="button"
            class="role-pill"
            :class="{ selected: role === 'admin' }"
            @click="role = 'admin'"
          >
            Admin
          </button>
        </div>
      </div>

      <!-- LOGIN FORM -->
      <form v-if="mode === 'login'" class="auth-form" @submit.prevent="handleLoginSubmit">
        <div class="field">
          <label for="login-contact">Email or Phone</label>
          <input
            id="login-contact"
            v-model="loginContact"
            type="text"
            placeholder="passenger@kampotvan.kh or 012 345 678"
            required
          />
        </div>

        <div class="field">
          <label for="login-password">Password</label>
          <input
            id="login-password"
            v-model="loginPassword"
            type="password"
            placeholder="Enter password"
            required
          />
        </div>

        <p v-if="errorMsg" class="error-banner">{{ errorMsg }}</p>

        <button type="submit" class="btn-submit">
          Log In as {{ role === 'admin' ? 'Admin' : 'Passenger' }}
        </button>

        <div class="demo-box">
          <span>Quick demo login:</span>
          <button type="button" class="demo-btn" @click="fillDemo('passenger')">
            Passenger Demo
          </button>
          <button type="button" class="demo-btn" @click="fillDemo('admin')">
            Admin Demo
          </button>
        </div>
      </form>

      <!-- REGISTER FORM -->
      <form v-else class="auth-form" @submit.prevent="handleRegisterSubmit">
        <div class="field">
          <label for="reg-name">Full Name</label>
          <input
            id="reg-name"
            v-model="regName"
            type="text"
            placeholder="Enter your full name"
            required
          />
        </div>

        <div class="field">
          <label for="reg-contact">Email or Phone Number</label>
          <input
            id="reg-contact"
            v-model="regContact"
            type="text"
            placeholder="e.g. sophea@example.com or 097 471 7097"
            required
          />
        </div>

        <div class="field">
          <label for="reg-password">Password</label>
          <input
            id="reg-password"
            v-model="regPassword"
            type="password"
            placeholder="At least 6 characters"
            required
          />
        </div>

        <p v-if="errorMsg" class="error-banner">{{ errorMsg }}</p>

        <button type="submit" class="btn-submit">
          Register as {{ role === 'admin' ? 'Admin' : 'Passenger' }}
        </button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.auth-wrapper {
  display: flex;
  justify-content: center;
  padding: 1rem 0 2rem;
}

.auth-card {
  width: 100%;
  max-width: 440px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1.5rem;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.eyebrow {
  margin: 0 0 0.2rem;
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #2563eb;
}

.auth-header h1 {
  margin: 0;
  font-size: 1.5rem;
  color: #0f172a;
}

.subtitle {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: #475569;
}

.mode-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  background: #f1f5f9;
  padding: 0.25rem;
  border-radius: 10px;
  gap: 0.25rem;
}

.mode-tab {
  border: none;
  background: transparent;
  padding: 0.55rem;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 700;
  color: #475569;
  cursor: pointer;
}

.mode-tab.active {
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.role-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.role-label {
  font-size: 0.84rem;
  font-weight: 600;
  color: #334155;
}

.role-pills {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.6rem;
}

.role-pill {
  padding: 0.6rem;
  border-radius: 9px;
  border: 1.5px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-weight: 700;
  font-size: 0.88rem;
  cursor: pointer;
}

.role-pill.selected {
  border-color: #1d4ed8;
  background: #eff6ff;
  color: #1d4ed8;
}

.auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.32rem;
}

.field label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155;
}

.field input {
  padding: 0.65rem 0.8rem;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 0.92rem;
  color: #0f172a;
}

.field input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.error-banner {
  margin: 0;
  padding: 0.65rem 0.8rem;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #991b1b;
  font-size: 0.85rem;
  font-weight: 600;
}

.btn-submit {
  background: #1d4ed8;
  color: #ffffff;
  border: none;
  border-radius: 9px;
  padding: 0.75rem 1rem;
  font-size: 0.92rem;
  font-weight: 700;
  cursor: pointer;
}

.btn-submit:hover {
  background: #1e40af;
}

.demo-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  padding-top: 0.4rem;
  border-top: 1px solid #f1f5f9;
  font-size: 0.8rem;
  color: #64748b;
}

.demo-btn {
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #1e293b;
  border-radius: 6px;
  padding: 0.3rem 0.55rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.demo-btn:hover {
  background: #e2e8f0;
}
</style>