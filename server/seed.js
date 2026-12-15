export const DEMO_USERS = [
  {
    id: 'usr-sales-1',
    name: 'Rina Wijaya',
    email: 'rina.sales@visitflow.local',
    password: 'VisitFlow#2026',
    role: 'sales'
  },
  {
    id: 'usr-sales-2',
    name: 'Dimas Pratama',
    email: 'dimas.sales@visitflow.local',
    password: 'VisitFlow#2026',
    role: 'sales'
  },
  {
    id: 'usr-lead-1',
    name: 'Budi Santoso',
    email: 'budi.lead@visitflow.local',
    password: 'LeadFlow#2026',
    role: 'supervisor'
  }
];

export const MASTER_ENTITIES = [
  {
    id: 'ent-001',
    name: 'Kantor Layanan Melati',
    type: 'Instansi',
    segment: 'B2G',
    region: 'Bandung'
  },
  {
    id: 'ent-002',
    name: 'Toko Sinar Jaya',
    type: 'Perusahaan',
    segment: 'B2B',
    region: 'Jakarta'
  },
  {
    id: 'ent-003',
    name: 'Dinas Koperasi Nusantara',
    type: 'Instansi',
    segment: 'B2G',
    region: 'Semarang'
  },
  {
    id: 'ent-004',
    name: 'PT Karya Logistik Mandiri',
    type: 'Perusahaan',
    segment: 'B2B',
    region: 'Surabaya'
  },
  {
    id: 'ent-005',
    name: 'Balai Diklat Harapan',
    type: 'Instansi',
    segment: 'B2G',
    region: 'Bandung'
  },
  {
    id: 'ent-006',
    name: 'CV Sentosa Teknik',
    type: 'Perusahaan',
    segment: 'B2B',
    region: 'Bekasi'
  }
];

export const INITIAL_ACTIVITIES = [
  {
    id: 'act-101',
    entityId: 'ent-001',
    entityName: 'Kantor Layanan Melati',
    entityType: 'Instansi',
    region: 'Bandung',
    segment: 'B2G',
    visitDate: '2026-03-10',
    status: 'VISITED',
    salesName: 'Rina Wijaya',
    ownerId: 'usr-sales-1'
  },
  {
    id: 'act-102',
    entityId: 'ent-002',
    entityName: 'Toko Sinar Jaya',
    entityType: 'Perusahaan',
    region: 'Jakarta',
    segment: 'B2B',
    visitDate: '2026-03-15',
    status: 'NOT_VISITED',
    salesName: 'Rina Wijaya',
    ownerId: 'usr-sales-1'
  },
  {
    id: 'act-103',
    entityId: 'ent-003',
    entityName: 'Dinas Koperasi Nusantara',
    entityType: 'Instansi',
    region: 'Semarang',
    segment: 'B2G',
    visitDate: '2026-03-22',
    status: 'NOT_VISITED',
    salesName: 'Dimas Pratama',
    ownerId: 'usr-sales-2'
  },
  {
    id: 'act-104',
    entityId: 'ent-004',
    entityName: 'PT Karya Logistik Mandiri',
    entityType: 'Perusahaan',
    region: 'Surabaya',
    segment: 'B2B',
    visitDate: '2026-03-28',
    status: 'VISITED',
    salesName: 'Dimas Pratama',
    ownerId: 'usr-sales-2'
  }
];
