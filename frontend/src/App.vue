<script setup lang="ts">
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useAuthStore } from './stores/authStore';

const authStore = useAuthStore();
const router = useRouter();

function handleLogout() {
  authStore.logout();
  router.push('/login');
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="topbar-inner">
        <RouterLink to="/" class="brand">
          <span class="brand-badge">KP ⇄ PP</span>
          <span>Kampot – Phnom Penh Minivan</span>
        </RouterLink>

        <nav class="nav-links" aria-label="Main navigation">
          <RouterLink to="/" class="nav-link">Trips</RouterLink>
          <RouterLink to="/bookings" class="nav-link">My Bookings</RouterLink>
          <RouterLink v-if="authStore.isAdmin" to="/operator" class="nav-link">
            Operator Panel
          </RouterLink>

          <template v-if="authStore.currentUser">
            <span class="user-badge" :class="authStore.currentUser.role">
              {{ authStore.currentUser.name }} · {{ authStore.currentUser.role.toUpperCase() }}
            </span>
            <button type="button" class="nav-btn" @click="handleLogout">
              Logout
            </button>
          </template>
          <RouterLink v-else to="/login" class="nav-link login-link">
            Login / Register
          </RouterLink>
        </nav>
      </div>
    </header>

    <main class="main-container">
      <RouterView />
    </main>
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  background: #f8fafc;
  color: #0f172a;
}

.topbar {
  background: #0f172a;
  color: #ffffff;
  border-bottom: 1px solid #1e293b;
}

.topbar-inner {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0.9rem 1.25rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  color: #ffffff;
  text-decoration: none;
  font-weight: 700;
  font-size: 1.05rem;
}

.brand-badge {
  background: #2563eb;
  color: #ffffff;
  font-size: 0.78rem;
  padding: 0.25rem 0.5rem;
  border-radius: 6px;
}

.nav-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.nav-link {
  color: #cbd5e1;
  text-decoration: none;
  padding: 0.45rem 0.8rem;
  border-radius: 8px;
  font-size: 0.92rem;
  font-weight: 500;
}

.nav-link:hover,
.nav-link.router-link-active {
  background: #1e293b;
  color: #ffffff;
}

.login-link {
  background: #2563eb;
  color: #ffffff;
  font-weight: 600;
}

.login-link:hover,
.login-link.router-link-active {
  background: #1d4ed8;
  color: #ffffff;
}

.user-badge {
  font-size: 0.78rem;
  font-weight: 700;
  padding: 0.3rem 0.65rem;
  border-radius: 999px;
}

.user-badge.admin {
  background: #fef3c7;
  color: #92400e;
}

.user-badge.passenger {
  background: #dbeafe;
  color: #1e40af;
}

.nav-btn {
  background: transparent;
  color: #e2e8f0;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 0.42rem 0.75rem;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
}

.nav-btn:hover {
  background: #1e293b;
  color: #ffffff;
}

.main-container {
  max-width: 1120px;
  margin: 0 auto;
  padding: 1.5rem 1.25rem 3rem;
}
</style>