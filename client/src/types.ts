export type Segment = 'B2G' | 'B2B';
export type VisitStatus = 'NOT_VISITED' | 'VISITED';

export interface UserSession {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: 'sales' | 'supervisor';
  };
}

export interface EntityOption {
  id: string;
  name: string;
  type: string;
  segment: Segment;
  region: string;
}

export interface VisitActivity {
  id: string;
  entityId: string;
  entityName: string;
  entityType: string;
  region: string;
  segment: Segment;
  visitDate: string;
  status: VisitStatus;
  salesName: string;
  ownerId: string;
}

export interface ActivitySummary {
  total: number;
  visited: number;
  notVisited: number;
}
