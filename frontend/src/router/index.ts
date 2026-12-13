import { createRouter, createWebHistory } from 'vue-router';
import HomeView from '../views/HomeView.vue';
import TripDetailView from '../views/TripDetailView.vue';
import MyBookingsView from '../views/MyBookingsView.vue';
import OperatorView from '../views/OperatorView.vue';
import LoginView from '../views/LoginView.vue';
import { useAuthStore } from '../stores/authStore';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'trips', component: HomeView },
    {
      path: '/trips/:id',
      name: 'trip-detail',
      component: TripDetailView,
      meta: { requiresAuth: true },
    },
    {
      path: '/bookings',
      name: 'bookings',
      component: MyBookingsView,
      meta: { requiresAuth: true },
    },
    {
      path: '/operator',
      name: 'operator',
      component: OperatorView,
      meta: { requiresAuth: true, requiresAdmin: true },
    },
    { path: '/login', name: 'login', component: LoginView },
  ],
});

router.beforeEach((to) => {
  const authStore = useAuthStore();

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return {
      path: '/login',
      query: {
        redirect: to.fullPath,
        tab: 'register',
      },
    };
  }

  if (to.meta.requiresAdmin && !authStore.isAdmin) {
    return {
      path: '/login',
      query: {
        redirect: to.fullPath,
        tab: 'login',
      },
    };
  }

  return true;
});

export default router;