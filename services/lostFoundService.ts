import api from './apiClient';

export interface LostFoundItem {
  id: string;
  type: 'LOST' | 'FOUND';
  title: string;
  location: string;
  date: string;
  description: string;
  reportedBy: string;
  contact: string;
  status: 'OPEN' | 'RESOLVED';
}

export interface CreateLostFoundRequest {
  type: 'LOST' | 'FOUND';
  title: string;
  location: string;
  description?: string;
  contact?: string;
}

const MOCK_ITEMS: LostFoundItem[] = [
  {
    id: 'LF-101',
    type: 'LOST',
    title: 'Blue Car Key Fob (Hyundai)',
    location: 'Basement Parking B2, near Pillar 14',
    date: 'Today, 2:30 PM',
    description: 'Black and silver key fob with blue silicone cover and small teddy bear keychain.',
    reportedBy: 'Kavita Roy (A-804)',
    contact: '+91 98451 00234',
    status: 'OPEN',
  },
  {
    id: 'LF-102',
    type: 'FOUND',
    title: 'Kids Titan Watch (Pink)',
    location: 'Children Play Area Bench',
    date: 'Yesterday, 6:00 PM',
    description: 'Pink strap digital sports watch found on the wooden bench next to swings. Handed to Tower B Security.',
    reportedBy: 'Security Guard Ram',
    contact: 'Tower B Main Desk',
    status: 'OPEN',
  },
  {
    id: 'LF-103',
    type: 'FOUND',
    title: 'Reading Glasses with Brown Leather Case',
    location: 'Clubhouse Library Room',
    date: '02 Oct, 11:00 AM',
    description: 'Rectangular gold-rimmed glasses in brown case. Deposited with clubhouse manager.',
    reportedBy: 'Clubhouse Reception',
    contact: 'Clubhouse Desk',
    status: 'RESOLVED',
  },
  {
    id: 'LF-104',
    type: 'LOST',
    title: 'Gym Water Bottle (Black Hydroflask)',
    location: 'Clubhouse Gymnasium / Treadmill area',
    date: '01 Oct, 8:00 AM',
    description: 'Matte black 1-litre bottle with red sticker.',
    reportedBy: 'Rahul Verma (C-302)',
    contact: '+91 98765 43210',
    status: 'OPEN',
  },
];

function normalizeLostFoundItem(raw: any): LostFoundItem {
  return {
    id: String(raw.id),
    type: raw.type === 'FOUND' ? 'FOUND' : 'LOST',
    title: raw.title || 'Untitled',
    location: raw.location || 'Community Premises',
    date: raw.date || raw.dateOccurred || (raw.createdAt ? new Date(raw.createdAt).toLocaleDateString() : 'Recently'),
    description: raw.description || '',
    reportedBy: raw.reportedBy || raw.reporterName || 'Resident',
    contact: raw.contact || 'Via in-app chat',
    status: (raw.status === 'RESOLVED' || raw.status === 'CLAIMED') ? 'RESOLVED' : 'OPEN',
  };
}

export const lostFoundService = {
  async getItems(): Promise<LostFoundItem[]> {
    for (const path of ['/lost-found/items', '/marketplace/lost-and-found']) {
      try {
        const res = await api.get<any>(path);
        const rawList = Array.isArray(res.data) ? res.data : (res.data?.content || []);
        if (rawList.length > 0) {
          return rawList.map(normalizeLostFoundItem);
        }
      } catch {
        // try next path
      }
    }
    return [...MOCK_ITEMS];
  },

  async createItem(data: CreateLostFoundRequest): Promise<LostFoundItem> {
    const payload = {
      title: data.title,
      type: data.type,
      location: data.location,
      description: data.description,
      contact: data.contact,
    };
    for (const path of ['/lost-found/items', '/marketplace/lost-and-found']) {
      try {
        const res = await api.post<any>(path, payload);
        if (res.data) return normalizeLostFoundItem(res.data);
      } catch {
        // try next path
      }
    }
    const mock: LostFoundItem = {
      id: `LF-${Math.floor(100 + Math.random() * 900)}`,
      type: data.type,
      title: data.title,
      location: data.location,
      date: 'Just now',
      description: data.description || 'No additional details provided.',
      reportedBy: 'You (Current Resident)',
      contact: data.contact || 'Via in-app chat',
      status: 'OPEN',
    };
    MOCK_ITEMS.unshift(mock);
    return mock;
  },

  async claimItem(itemId: string): Promise<void> {
    for (const path of [`/lost-found/items/${itemId}/claim`, `/marketplace/lost-and-found/${itemId}/claim`]) {
      try {
        await api.post(path);
        return;
      } catch {
        // try next path
      }
    }
  },
};
