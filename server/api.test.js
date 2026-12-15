import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from './index.js';
import { createStore } from './store.js';

async function withServer(fn) {
  const store = createStore();
  const app = createApp(store);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('menolak akses endpoint tanpa auth', async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/activities`);
    assert.equal(res.status, 401);
  });
});

test('kombinasi filter segment, status, tanggal inklusif, search, dan konsistensi ringkasan', async () => {
  await withServer(async (baseUrl) => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'budi.lead@visitflow.local',
        password: 'LeadFlow#2026'
      })
    });
    assert.equal(loginRes.status, 200);
    const { token } = await loginRes.json();

    const query =
      'segment=B2G&status=VISITED&from=2026-03-01&to=2026-03-31&search=melati';
    const res = await fetch(`${baseUrl}/api/activities?${query}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].entityName, 'Kantor Layanan Melati');
    assert.equal(body.summary.total, body.data.length);
    assert.equal(body.summary.visited, 1);
  });
});

test('validasi create activity, salesName otomatis sesuai user login, dan update status tersimpan', async () => {
  await withServer(async (baseUrl) => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'rina.sales@visitflow.local',
        password: 'VisitFlow#2026'
      })
    });
    const { token } = await loginRes.json();

    const invalidRes = await fetch(`${baseUrl}/api/activities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ entityId: 'ent-001', segment: 'B2G' })
    });
    assert.equal(invalidRes.status, 400);

    const createRes = await fetch(`${baseUrl}/api/activities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        entityId: 'ent-001',
        segment: 'B2G',
        visitDate: '2026-04-05'
      })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data;
    assert.equal(created.salesName, 'Rina Wijaya');
    assert.equal(created.status, 'NOT_VISITED');

    const patchRes = await fetch(`${baseUrl}/api/activities/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status: 'VISITED' })
    });
    assert.equal(patchRes.status, 200);
    const updated = (await patchRes.json()).data;
    assert.equal(updated.status, 'VISITED');
  });
});

test('endpoint entitas menghindari duplikasi dan mendukung fallback riwayat', async () => {
  await withServer(async (baseUrl) => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'rina.sales@visitflow.local',
        password: 'VisitFlow#2026'
      })
    });
    const { token } = await loginRes.json();

    const res = await fetch(`${baseUrl}/api/entities?segment=B2G&search=melati`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.data.length, 1);
    assert.equal(body.data[0].name, 'Kantor Layanan Melati');
  });
});

test('supervisor dapat menugaskan kunjungan ke sales tertentu dan muncul di akun sales tersebut', async () => {
  await withServer(async (baseUrl) => {
    const supLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'budi.lead@visitflow.local',
        password: 'LeadFlow#2026'
      })
    });
    const { token: supToken } = await supLogin.json();

    const salesRes = await fetch(`${baseUrl}/api/sales`, {
      headers: { Authorization: `Bearer ${supToken}` }
    });
    assert.equal(salesRes.status, 200);
    const salesList = (await salesRes.json()).data;
    const dimas = salesList.find((s) => s.name === 'Dimas Pratama');
    assert.ok(dimas);

    const createRes = await fetch(`${baseUrl}/api/activities`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${supToken}`
      },
      body: JSON.stringify({
        entityId: 'ent-002',
        segment: 'B2B',
        visitDate: '2026-04-12',
        salesId: dimas.id
      })
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data;
    assert.equal(created.salesName, 'Dimas Pratama');
    assert.equal(created.ownerId, dimas.id);

    const dimasLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'dimas.sales@visitflow.local',
        password: 'VisitFlow#2026'
      })
    });
    const { token: dimasToken } = await dimasLogin.json();

    const actRes = await fetch(`${baseUrl}/api/activities?search=Sinar%20Jaya`, {
      headers: { Authorization: `Bearer ${dimasToken}` }
    });
    assert.equal(actRes.status, 200);
    const actBody = await actRes.json();
    assert.equal(actBody.data.length, 1);
    assert.equal(actBody.data[0].id, created.id);
  });
});
