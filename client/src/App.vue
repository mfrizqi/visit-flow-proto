<script setup lang="ts">
import { nextTick, onMounted, reactive, ref, watch } from 'vue';
import gsap from 'gsap';
import {
  createActivity,
  fetchActivities,
  fetchEntities,
  fetchSalesUsers,
  loginDemo,
  updateActivityStatus,
  type SalesUserOption
} from './api';
import type { ActivitySummary, EntityOption, Segment, UserSession, VisitActivity, VisitStatus } from './types';

const session = ref<UserSession | null>(null);
const loginForm = reactive({
  email: 'rina.sales@visitflow.local',
  password: 'VisitFlow#2026'
});
const authError = ref('');
const authLoading = ref(false);

const filters = reactive({
  search: '',
  segment: '',
  status: '',
  from: '',
  to: ''
});

const activities = ref<VisitActivity[]>([]);
const summary = ref<ActivitySummary>({ total: 0, visited: 0, notVisited: 0 });
const loadingList = ref(false);
const listError = ref('');

const entities = ref<EntityOption[]>([]);
const salesOptions = ref<SalesUserOption[]>([]);
const newVisit = reactive({
  entityId: '',
  segment: 'B2G' as Segment,
  visitDate: '2026-03-20',
  salesId: '',
  salesName: ''
});
const formErrors = reactive({
  entityId: '',
  segment: '',
  visitDate: '',
  salesId: '',
  submit: ''
});
const creating = ref(false);
const updatingId = ref<string | null>(null);
const toastMessage = ref('');
const workspaceRef = ref<HTMLElement | null>(null);

function showToast(msg: string) {
  toastMessage.value = msg;
  setTimeout(() => {
    if (toastMessage.value === msg) toastMessage.value = '';
  }, 3000);
}

function animateRows() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced || !workspaceRef.value) return;
  const rows = workspaceRef.value.querySelectorAll('[data-visit-row]');
  if (!rows.length) return;
  gsap.fromTo(
    rows,
    { opacity: 0, y: 10 },
    {
      opacity: 1,
      y: 0,
      duration: 0.36,
      stagger: 0.045,
      ease: 'power2.out',
      clearProps: 'transform'
    }
  );
}

async function handleLogin(email = loginForm.email, password = loginForm.password) {
  authError.value = '';
  authLoading.value = true;
  try {
    const res = await loginDemo(email, password);
    session.value = res;
    newVisit.salesId = res.user.id;
    newVisit.salesName = res.user.name;

    const tasks: Promise<unknown>[] = [loadEntities(), loadActivities()];
    if (res.user.role === 'supervisor') {
      tasks.push(loadSalesOptions());
    } else {
      salesOptions.value = [];
    }

    await Promise.all(tasks);
    await nextTick();
    animateRows();
  } catch (err) {
    authError.value = err instanceof Error ? err.message : 'Gagal masuk.';
  } finally {
    authLoading.value = false;
  }
}

function handleLogout() {
  session.value = null;
  activities.value = [];
  entities.value = [];
  salesOptions.value = [];
  listError.value = '';
}

async function loadSalesOptions() {
  if (!session.value || session.value.user.role !== 'supervisor') return;
  try {
    const res = await fetchSalesUsers(session.value.token);
    salesOptions.value = res.data;
    if (salesOptions.value.length > 0) {
      newVisit.salesId = salesOptions.value[0].id;
      newVisit.salesName = salesOptions.value[0].name;
    }
  } catch (err) {
    formErrors.submit = err instanceof Error ? err.message : 'Gagal memuat daftar sales.';
  }
}

async function loadEntities() {
  if (!session.value) return;
  try {
    const res = await fetchEntities(session.value.token, { segment: newVisit.segment });
    entities.value = res.data;
    if (!entities.value.some((e) => e.id === newVisit.entityId)) {
      newVisit.entityId = entities.value[0]?.id || '';
    }
  } catch (err) {
    formErrors.submit = err instanceof Error ? err.message : 'Gagal memuat daftar entitas.';
  }
}

async function loadActivities() {
  if (!session.value) return;
  loadingList.value = true;
  listError.value = '';
  try {
    const res = await fetchActivities(session.value.token, {
      segment: filters.segment || undefined,
      status: filters.status || undefined,
      from: filters.from || undefined,
      to: filters.to || undefined,
      search: filters.search.trim() || undefined
    });
    activities.value = res.data;
    summary.value = res.summary;
    await nextTick();
    animateRows();
  } catch (err) {
    listError.value = err instanceof Error ? err.message : 'Gagal memuat rencana kunjungan.';
  } finally {
    loadingList.value = false;
  }
}

function validateNewVisit(): boolean {
  formErrors.entityId = '';
  formErrors.segment = '';
  formErrors.visitDate = '';
  formErrors.salesId = '';
  formErrors.submit = '';

  let valid = true;
  if (!newVisit.entityId) {
    formErrors.entityId = 'Pilih entitas tujuan terlebih dahulu.';
    valid = false;
  }
  if (!newVisit.segment || !['B2G', 'B2B'].includes(newVisit.segment)) {
    formErrors.segment = 'Segmen harus dipilih (B2G atau B2B).';
    valid = false;
  }
  if (!newVisit.visitDate) {
    formErrors.visitDate = 'Tanggal kunjungan wajib diisi.';
    valid = false;
  }
  if (session.value?.user.role === 'supervisor' && !newVisit.salesId) {
    formErrors.salesId = 'Pilih sales yang ditugaskan.';
    valid = false;
  }
  return valid;
}

async function handleCreateVisit() {
  if (!session.value) return;
  if (!validateNewVisit()) return;

  creating.value = true;
  formErrors.submit = '';
  try {
    const isSupervisor = session.value.user.role === 'supervisor';
    const selectedSales = salesOptions.value.find((s) => s.id === newVisit.salesId);

    await createActivity(session.value.token, {
      entityId: newVisit.entityId,
      segment: newVisit.segment,
      visitDate: newVisit.visitDate,
      salesId: isSupervisor ? newVisit.salesId : session.value.user.id,
      salesName: isSupervisor ? selectedSales?.name : session.value.user.name
    });
    newVisit.visitDate = '';
    showToast('Rencana kunjungan berhasil ditambahkan.');
    await loadActivities();
  } catch (err) {
    formErrors.submit = err instanceof Error ? err.message : 'Gagal menyimpan rencana kunjungan.';
  } finally {
    creating.value = false;
  }
}

async function handleToggleStatus(item: VisitActivity) {
  if (!session.value) return;
  const nextStatus: VisitStatus = item.status === 'VISITED' ? 'NOT_VISITED' : 'VISITED';
  updatingId.value = item.id;
  listError.value = '';
  try {
    await updateActivityStatus(session.value.token, item.id, nextStatus);
    showToast(`Status diubah menjadi ${nextStatus}.`);
    await loadActivities();
  } catch (err) {
    listError.value = err instanceof Error ? err.message : 'Gagal memperbarui status kunjungan.';
  } finally {
    updatingId.value = null;
  }
}

function resetFilters() {
  filters.search = '';
  filters.segment = '';
  filters.status = '';
  filters.from = '';
  filters.to = '';
}

watch(
  () => [filters.search, filters.segment, filters.status, filters.from, filters.to],
  () => {
    if (session.value) {
      loadActivities();
    }
  }
);

watch(
  () => newVisit.segment,
  () => {
    if (session.value) {
      loadEntities();
    }
  }
);

onMounted(() => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReduced) {
    gsap.from('.hero-stagger', {
      opacity: 0,
      y: 12,
      duration: 0.45,
      stagger: 0.07,
      ease: 'power2.out',
      clearProps: 'transform'
    });
  }
});
</script>

<template>
  <div class="min-h-screen px-4 py-6 sm:px-8">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="hero-stagger flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white/95 px-6 py-4 shadow-card">
        <div class="flex items-center gap-3">
          <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand font-display text-lg font-bold text-white">
            VF
          </div>
          <div>
            <p class="font-mono text-[11px] uppercase tracking-wider text-brand">Field Visit Ledger</p>
            <h1 class="text-xl font-bold tracking-tight text-slate-900">Visit Flow</h1>
          </div>
        </div>

        <div v-if="session" class="flex items-center gap-3">
          <div class="text-right">
            <p class="text-sm font-semibold text-slate-900">{{ session.user.name }}</p>
            <p class="font-mono text-xs text-slate-500">{{ session.user.role }}</p>
          </div>
          <button
            type="button"
            @click="handleLogout"
            class="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand"
          >
            Keluar
          </button>
        </div>
      </header>

      <div
        v-if="toastMessage"
        role="status"
        aria-live="polite"
        class="rounded-xl border border-blue-200 bg-brand-soft px-4 py-2.5 text-sm font-medium text-brand-hover"
      >
        {{ toastMessage }}
      </div>

      <section
        v-if="!session"
        class="hero-stagger mx-auto grid max-w-3xl gap-6 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-card sm:grid-cols-2 sm:p-8"
      >
        <div class="space-y-3">
          <span class="inline-block rounded-full bg-brand-soft px-3 py-1 font-mono text-xs font-medium text-brand">
            Akses Terautentikasi
          </span>
          <h2 class="text-2xl font-bold leading-snug text-slate-900">
            Pantau kunjungan lapangan B2G & B2B lebih tertib.
          </h2>
          <p class="text-sm leading-relaxed text-slate-600">
            Masuk menggunakan akun demo untuk mengelola rencana kunjungan, memfilter data lintas kriteria, dan memperbarui status kunjungan langsung ke backend.
          </p>
          <div class="space-y-2 pt-2">
            <button
              type="button"
              @click="handleLogin('rina.sales@visitflow.local', 'VisitFlow#2026')"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs hover:border-brand/40 hover:bg-brand-soft/60"
            >
              <span class="block font-semibold text-slate-900">Demo Sales: Rina Wijaya</span>
              <span class="font-mono text-slate-500">rina.sales@visitflow.local / VisitFlow#2026</span>
            </button>
            <button
              type="button"
              @click="handleLogin('budi.lead@visitflow.local', 'LeadFlow#2026')"
              class="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs hover:border-brand/40 hover:bg-brand-soft/60"
            >
              <span class="block font-semibold text-slate-900">Demo Supervisor: Budi Santoso</span>
              <span class="font-mono text-slate-500">budi.lead@visitflow.local / LeadFlow#2026</span>
            </button>
          </div>
        </div>

        <form @submit.prevent="handleLogin()" class="flex flex-col justify-center space-y-4">
          <div>
            <label for="login-email" class="mb-1 block text-xs font-medium text-slate-700">Email</label>
            <input
              id="login-email"
              v-model="loginForm.email"
              type="email"
              required
              class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
          <div>
            <label for="login-password" class="mb-1 block text-xs font-medium text-slate-700">Password</label>
            <input
              id="login-password"
              v-model="loginForm.password"
              type="password"
              required
              class="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </div>
          <p v-if="authError" role="alert" class="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {{ authError }}
          </p>
          <button
            type="submit"
            :disabled="authLoading"
            class="min-h-[44px] w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
          >
            {{ authLoading ? 'Memverifikasi...' : 'Masuk ke Visit Flow' }}
          </button>
        </form>
      </section>

      <main v-else ref="workspaceRef" class="space-y-6">
        <section class="hero-stagger grid gap-4 sm:grid-cols-3">
          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">Total Rencana (Terfilter)</p>
            <p class="mt-1 font-mono text-2xl font-medium text-slate-900">{{ summary.total }}</p>
          </div>
          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">Status VISITED</p>
            <p class="mt-1 font-mono text-2xl font-medium text-emerald-700">{{ summary.visited }}</p>
          </div>
          <div class="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-card">
            <p class="text-xs font-medium text-slate-500">Status NOT_VISITED</p>
            <p class="mt-1 font-mono text-2xl font-medium text-amber-700">{{ summary.notVisited }}</p>
          </div>
        </section>

        <section class="hero-stagger rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-lg font-bold text-slate-900">Tambah Rencana Kunjungan</h2>
              <p class="text-xs text-slate-500">
                {{
                  session.user.role === 'supervisor'
                    ? 'Pilih segmen, entitas tujuan, tanggal kunjungan, dan sales yang ditugaskan.'
                    : 'Pilih segmen, entitas tujuan, tanggal kunjungan, dan nama sales.'
                }}
              </p>
            </div>
          </div>

          <form @submit.prevent="handleCreateVisit" novalidate class="grid gap-4 md:grid-cols-5">
            <div>
              <label for="new-segment" class="mb-1 block text-xs font-medium text-slate-700">Segmen *</label>
              <select
                id="new-segment"
                v-model="newVisit.segment"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="B2G">B2G</option>
                <option value="B2B">B2B</option>
              </select>
              <p v-if="formErrors.segment" class="mt-1 text-xs text-red-600">{{ formErrors.segment }}</p>
            </div>

            <div class="md:col-span-2">
              <label for="new-entity" class="mb-1 block text-xs font-medium text-slate-700">Entitas *</label>
              <select
                id="new-entity"
                v-model="newVisit.entityId"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="">-- Pilih Entitas --</option>
                <option v-for="ent in entities" :key="ent.id" :value="ent.id">
                  {{ ent.name }} ({{ ent.type }} · {{ ent.region }})
                </option>
              </select>
              <p v-if="formErrors.entityId" class="mt-1 text-xs text-red-600">{{ formErrors.entityId }}</p>
            </div>

            <div>
              <label for="new-date" class="mb-1 block text-xs font-medium text-slate-700">Tanggal Kunjungan *</label>
              <input
                id="new-date"
                v-model="newVisit.visitDate"
                type="date"
                class="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
              <p v-if="formErrors.visitDate" class="mt-1 text-xs text-red-600">{{ formErrors.visitDate }}</p>
            </div>

            <div>
              <label
                :for="session.user.role === 'supervisor' ? 'new-sales-select' : 'new-sales'"
                class="mb-1 block text-xs font-medium text-slate-700"
              >
                Nama Sales {{ session.user.role === 'supervisor' ? '*' : '' }}
              </label>

              <select
                v-if="session.user.role === 'supervisor'"
                id="new-sales-select"
                v-model="newVisit.salesId"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="">-- Pilih Sales --</option>
                <option v-for="sales in salesOptions" :key="sales.id" :value="sales.id">
                  {{ sales.name }}
                </option>
              </select>

              <input
                v-else
                id="new-sales"
                v-model="newVisit.salesName"
                readonly
                type="text"
                class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm read-only:bg-slate-50 read-only:text-slate-600 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
              <p v-if="formErrors.salesId" class="mt-1 text-xs text-red-600">{{ formErrors.salesId }}</p>
            </div>

            <div class="flex items-end justify-between gap-3 md:col-span-5">
              <p v-if="formErrors.submit" role="alert" class="text-xs font-medium text-red-600">
                {{ formErrors.submit }}
              </p>
              <span v-else class="text-xs text-slate-400">* Wajib diisi</span>
              <button
                type="submit"
                :disabled="creating"
                class="min-h-[44px] rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
              >
                {{ creating ? 'Menyimpan...' : 'Simpan Rencana' }}
              </button>
            </div>
          </form>
        </section>

        <section class="hero-stagger rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card">
          <div class="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div class="lg:col-span-2">
              <label for="filter-search" class="mb-1 block text-xs font-medium text-slate-700">Cari Nama Entitas</label>
              <input
                id="filter-search"
                v-model="filters.search"
                type="search"
                placeholder="Contoh: Melati atau Sinar Jaya"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label for="filter-segment" class="mb-1 block text-xs font-medium text-slate-700">Segmen</label>
              <select
                id="filter-segment"
                v-model="filters.segment"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="">Semua</option>
                <option value="B2G">B2G</option>
                <option value="B2B">B2B</option>
              </select>
            </div>

            <div>
              <label for="filter-status" class="mb-1 block text-xs font-medium text-slate-700">Status</label>
              <select
                id="filter-status"
                v-model="filters.status"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              >
                <option value="">Semua</option>
                <option value="NOT_VISITED">NOT_VISITED</option>
                <option value="VISITED">VISITED</option>
              </select>
            </div>

            <div>
              <label for="filter-from" class="mb-1 block text-xs font-medium text-slate-700">Dari Tanggal</label>
              <input
                id="filter-from"
                v-model="filters.from"
                type="date"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div>
              <label for="filter-to" class="mb-1 block text-xs font-medium text-slate-700">Sampai Tanggal</label>
              <input
                id="filter-to"
                v-model="filters.to"
                type="date"
                class="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-xs focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>
          </div>

          <div v-if="listError" role="alert" class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {{ listError }}
          </div>

          <div v-else-if="loadingList" class="space-y-3 py-4">
            <div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-xl bg-slate-100" />
          </div>

          <div
            v-else-if="activities.length === 0"
            class="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center"
          >
            <p class="font-display text-base font-bold text-slate-800">Tidak ada rencana kunjungan yang cocok</p>
            <p class="mt-1 text-xs text-slate-500">Coba ubah kombinasi filter atau reset filter untuk melihat seluruh data.</p>
            <button
              type="button"
              @click="resetFilters"
              class="mt-4 min-h-[40px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Reset Filter
            </button>
          </div>

          <div v-else class="overflow-x-auto">
            <table class="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th class="px-3 py-3">Entitas</th>
                  <th class="px-3 py-3">Segmen</th>
                  <th class="px-3 py-3">Wilayah</th>
                  <th class="px-3 py-3">Sales</th>
                  <th class="px-3 py-3">Tanggal</th>
                  <th class="px-3 py-3">Status</th>
                  <th class="px-3 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr
                  v-for="item in activities"
                  :key="item.id"
                  data-visit-row
                  class="hover:bg-slate-50/80"
                >
                  <td class="px-3 py-3.5">
                    <p class="font-semibold text-slate-900">{{ item.entityName }}</p>
                    <p class="font-mono text-[11px] text-slate-500">{{ item.entityType }} · {{ item.id }}</p>
                  </td>
                  <td class="px-3 py-3.5">
                    <span class="rounded-lg bg-brand-soft px-2.5 py-1 font-mono text-xs font-medium text-brand">
                      {{ item.segment }}
                    </span>
                  </td>
                  <td class="px-3 py-3.5 text-slate-700">{{ item.region }}</td>
                  <td class="px-3 py-3.5 text-slate-700">{{ item.salesName }}</td>
                  <td class="px-3 py-3.5 font-mono text-xs text-slate-700">{{ item.visitDate }}</td>
                  <td class="px-3 py-3.5">
                    <span
                      :class="[
                        'inline-block rounded-full px-2.5 py-1 font-mono text-xs font-medium',
                        item.status === 'VISITED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      ]"
                    >
                      {{ item.status }}
                    </span>
                  </td>
                  <td class="px-3 py-3.5 text-right">
                    <button
                      type="button"
                      :disabled="updatingId === item.id"
                      @click="handleToggleStatus(item)"
                      class="min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:border-brand hover:text-brand disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-brand"
                    >
                      {{
                        updatingId === item.id
                          ? 'Menyimpan...'
                          : item.status === 'VISITED'
                            ? 'Tandai NOT_VISITED'
                            : 'Tandai VISITED'
                      }}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>
