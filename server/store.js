import crypto from 'node:crypto';
import { DEMO_USERS, INITIAL_ACTIVITIES, MASTER_ENTITIES } from './seed.js';

const VALID_SEGMENTS = new Set(['B2G', 'B2B']);
const VALID_STATUSES = new Set(['NOT_VISITED', 'VISITED']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function createStore() {
  let entities = structuredClone(MASTER_ENTITIES);
  let activities = structuredClone(INITIAL_ACTIVITIES);
  const sessions = new Map();

  function authenticate(email, password) {
    if (typeof email !== 'string' || typeof password !== 'string') return null;
    const normalized = email.trim().toLowerCase();
    const user = DEMO_USERS.find(
      (u) => u.email.toLowerCase() === normalized && u.password === password
    );
    if (!user) return null;

    const token = crypto.randomBytes(24).toString('hex');
    const session = {
      token,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };
    sessions.set(token, session);
    return session;
  }

  function getSession(token) {
    if (!token || typeof token !== 'string') return null;
    return sessions.get(token) || null;
  }

  function canAccessActivity(session, activity) {
    if (!session || !activity) return false;
    if (session.role === 'supervisor') return true;
    return activity.ownerId === session.userId;
  }

  function listSales() {
    return DEMO_USERS.filter((u) => u.role === 'sales').map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role
    }));
  }

  function listEntities({ segment = '', search = '' } = {}) {
    const seg = String(segment || '').trim().toUpperCase();
    const q = String(search || '').trim().toLowerCase();

    if (seg && !VALID_SEGMENTS.has(seg)) {
      return { error: 'Segment entitas harus B2G atau B2B.' };
    }

    const matchesMaster = entities.filter((ent) => {
      const okSeg = !seg || ent.segment === seg;
      const okSearch = !q || ent.name.toLowerCase().includes(q);
      return okSeg && okSearch;
    });

    const sourcePool =
      matchesMaster.length > 0
        ? matchesMaster
        : activities
            .filter((act) => {
              const okSeg = !seg || act.segment === seg;
              const okSearch = !q || act.entityName.toLowerCase().includes(q);
              return okSeg && okSearch;
            })
            .map((act) => ({
              id: act.entityId,
              name: act.entityName,
              type: act.entityType || 'Entitas Riwayat',
              segment: act.segment,
              region: act.region || 'Nasional'
            }));

    const seen = new Map();
    for (const item of sourcePool) {
      const key = `${item.name.trim().toLowerCase()}|${String(item.type || '').trim().toLowerCase()}|${item.segment}`;
      if (!seen.has(key)) {
        seen.set(key, item);
      }
    }

    return {
      data: Array.from(seen.values()),
      source: matchesMaster.length > 0 ? 'master' : 'history-fallback'
    };
  }

  function listActivities(session, query = {}) {
    const seg = query.segment ? String(query.segment).trim().toUpperCase() : '';
    const status = query.status ? String(query.status).trim().toUpperCase() : '';
    const from = query.from ? String(query.from).trim() : '';
    const to = query.to ? String(query.to).trim() : '';
    const search = query.search ? String(query.search).trim().toLowerCase() : '';

    if (seg && !VALID_SEGMENTS.has(seg)) {
      return { error: 'Filter segment tidak valid (gunakan B2G atau B2B).' };
    }
    if (status && !VALID_STATUSES.has(status)) {
      return { error: 'Filter status tidak valid (gunakan NOT_VISITED atau VISITED).' };
    }
    if (from && !DATE_RE.test(from)) {
      return { error: 'Format tanggal "from" harus YYYY-MM-DD.' };
    }
    if (to && !DATE_RE.test(to)) {
      return { error: 'Format tanggal "to" harus YYYY-MM-DD.' };
    }
    if (from && to && from > to) {
      return { error: 'Tanggal mulai (from) tidak boleh lebih besar dari tanggal akhir (to).' };
    }

    const visibleBase =
      session.role === 'supervisor'
        ? activities
        : activities.filter((act) => act.ownerId === session.userId);

    const filtered = visibleBase.filter((act) => {
      if (seg && act.segment !== seg) return false;
      if (status && act.status !== status) return false;
      if (from && act.visitDate < from) return false;
      if (to && act.visitDate > to) return false;
      if (search && !act.entityName.toLowerCase().includes(search)) return false;
      return true;
    });

    const summary = {
      total: filtered.length,
      visited: filtered.filter((a) => a.status === 'VISITED').length,
      notVisited: filtered.filter((a) => a.status === 'NOT_VISITED').length
    };

    return { data: filtered, summary };
  }

  function createActivity(session, payload = {}) {
    const entityId = typeof payload.entityId === 'string' ? payload.entityId.trim() : '';
    const segment = typeof payload.segment === 'string' ? payload.segment.trim().toUpperCase() : '';
    const visitDate = typeof payload.visitDate === 'string' ? payload.visitDate.trim() : '';
    const requestedSalesId =
      typeof payload.salesId === 'string' ? payload.salesId.trim() : '';
    const requestedSalesName =
      typeof payload.salesName === 'string' ? payload.salesName.trim() : '';

    if (!entityId) {
      return { error: 'Entitas wajib dipilih.' };
    }
    if (!VALID_SEGMENTS.has(segment)) {
      return { error: 'Segmen wajib dipilih (B2G atau B2B).' };
    }
    if (!visitDate || !DATE_RE.test(visitDate)) {
      return { error: 'Tanggal kunjungan wajib diisi dengan format YYYY-MM-DD.' };
    }

    if (
      session.role === 'sales' &&
      ((requestedSalesId && requestedSalesId !== session.userId) ||
        (requestedSalesName && requestedSalesName !== session.name))
    ) {
      return { error: 'Akun sales tidak diizinkan mengubah nama sales ke pengguna lain.' };
    }

    const entity =
      entities.find((e) => e.id === entityId) ||
      activities.find((a) => a.entityId === entityId);

    if (!entity) {
      return { error: 'Entitas tidak ditemukan pada data valid.' };
    }

    let assignedSalesName = session.name;
    let assignedOwnerId = session.userId;

    if (session.role === 'supervisor') {
      if (requestedSalesId) {
        const targetUser = DEMO_USERS.find((u) => u.id === requestedSalesId);
        if (!targetUser) {
          return { error: 'Sales yang dipilih tidak valid.' };
        }
        assignedSalesName = targetUser.name;
        assignedOwnerId = targetUser.id;
      } else if (requestedSalesName) {
        const targetUser = DEMO_USERS.find(
          (u) => u.name.toLowerCase() === requestedSalesName.toLowerCase()
        );
        assignedSalesName = targetUser ? targetUser.name : requestedSalesName;
        assignedOwnerId = targetUser ? targetUser.id : session.userId;
      }
    }

    const resolvedEntityName = entity.name || entity.entityName;
    const resolvedEntityType = entity.type || entity.entityType || 'Entitas';
    const resolvedRegion = entity.region || 'Nasional';

    const newActivity = {
      id: `act-${Date.now()}-${crypto.randomInt(100, 999)}`,
      entityId: entity.entityId || entity.id,
      entityName: resolvedEntityName,
      entityType: resolvedEntityType,
      region: resolvedRegion,
      segment,
      visitDate,
      status: 'NOT_VISITED',
      salesName: assignedSalesName,
      ownerId: assignedOwnerId
    };

    activities = [newActivity, ...activities];
    return { data: newActivity };
  }

  function updateActivityStatus(session, id, payload = {}) {
    if (typeof id !== 'string' || !id.trim()) {
      return { statusCode: 400, error: 'ID aktivitas tidak valid.' };
    }
    const status = typeof payload.status === 'string' ? payload.status.trim().toUpperCase() : '';
    if (!VALID_STATUSES.has(status)) {
      return { statusCode: 400, error: 'Status harus VISITED atau NOT_VISITED.' };
    }

    const idx = activities.findIndex((a) => a.id === id.trim());
    if (idx === -1) {
      return { statusCode: 404, error: 'Rencana kunjungan tidak ditemukan.' };
    }

    const current = activities[idx];
    if (!canAccessActivity(session, current)) {
      return { statusCode: 403, error: 'Akses ditolak untuk aktivitas milik pengguna lain.' };
    }

    const updated = { ...current, status };
    activities[idx] = updated;
    return { statusCode: 200, data: updated };
  }

  function resetSeed() {
    entities = structuredClone(MASTER_ENTITIES);
    activities = structuredClone(INITIAL_ACTIVITIES);
    sessions.clear();
  }

  return {
    authenticate,
    getSession,
    listSales,
    listEntities,
    listActivities,
    createActivity,
    updateActivityStatus,
    resetSeed
  };
}
