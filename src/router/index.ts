import DevicePartList from '@/views/DevicePartList.vue'
import { createRouter, createWebHistory } from 'vue-router'
import DeviceRepair from '../views/DeviceRepair.vue'
import DashBoard from '@/views/DashBoard.vue'
import RepairServices from '@/views/RepairServices.vue'
import GeneralCustomerList from '@/views/GeneralCustomerList.vue'
import RequestCustomerList from '@/views/RequestCustomerList.vue'
import SalesReport from '@/views/SalesReport.vue'
import Statistics from '@/views/Statistics.vue'
import WarrentyReport from '@/views/WarrentyReport.vue'
import { getToken } from '@/auth/authStorage.ts'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/repair-services',
      name: 'other services',
      component: RepairServices,
    },
    {
      path: '/part-repair',
      name: 'repair',
      component: DeviceRepair,
    },
    {
      path: '/part-list',
      name: 'century-parts',
      component: DevicePartList,
    },
    {
      path: '/customer-list',
      name: 'general-customers',
      component: GeneralCustomerList,
    },
    {
      path: '/request-list',
      name: 'requests',
      component: RequestCustomerList,
    },
    {
      path: '/sales-report',
      name: 'sales-report',
      component: SalesReport,
    },
    {
      path: '/statistics',
      name: 'statistics',
      component: Statistics,
    },
    {
      path: '/warrenty-report',
      name: 'warrenty-report',
      component: WarrentyReport,
    },
    {
      path: '/',
      name: 'main',
      component: DashBoard,
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/PageNotFound.vue'),
      meta: { public: true },
    },
  ],
})

router.beforeEach((to) => {
  const loggedIn = !!getToken() // also catches an expired token on every navigation
  if (!to.meta.public && !loggedIn) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.name === 'login' && loggedIn) return '/'
})

export default router
