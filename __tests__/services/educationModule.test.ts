import apiClient from '@/services/apiClient';
import { educationService } from '@/services/educationService';
import {
  enqueueAttendance,
  flushAttendanceQueue,
  listQueuedAttendance,
} from '@/services/educationOfflineQueue';

const mockMemStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn((k: string) => Promise.resolve(mockMemStore.get(k) ?? null)),
    setItem: jest.fn((k: string, v: string) => {
      mockMemStore.set(k, v);
      return Promise.resolve();
    }),
    removeItem: jest.fn((k: string) => {
      mockMemStore.delete(k);
      return Promise.resolve();
    }),
  },
}));

jest.mock('@/services/apiClient', () => {
  const client = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
    defaults: { baseURL: 'https://api.manacommunity.test/api' },
  };
  return {
    __esModule: true,
    default: client,
    api: client,
  };
});

const mockApi = apiClient as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  put: jest.Mock;
  patch: jest.Mock;
  delete: jest.Mock;
};

describe('Mobile Education Offline Queue & V632 API Service', () => {
  beforeEach(() => {
    mockMemStore.clear();
    jest.clearAllMocks();
  });

  it('deduplicates queued offline attendance per student/date and retains failed entries on partial flush', async () => {
    await enqueueAttendance({
      institutionId: 10,
      studentId: 1,
      enrollmentId: 100,
      attendanceDate: '2026-12-02',
      status: 'ABSENT',
    });
    // Overwriting same student & date should deduplicate cleanly
    await enqueueAttendance({
      institutionId: 10,
      studentId: 1,
      enrollmentId: 100,
      attendanceDate: '2026-12-02',
      status: 'PRESENT',
    });
    await enqueueAttendance({
      institutionId: 10,
      studentId: 2,
      enrollmentId: 101,
      attendanceDate: '2026-12-02',
      status: 'ABSENT',
    });

    const queued = await listQueuedAttendance(10);
    expect(queued).toHaveLength(2);
    expect(queued.find((q) => q.studentId === 1)?.status).toBe('PRESENT');

    // Mock server acknowledging only student 1
    mockApi.post.mockResolvedValueOnce({
      data: { synced: [{ clientQueueId: queued[0].clientQueueId }] },
    });

    const flushed = await flushAttendanceQueue(10);
    expect(flushed).toEqual({ syncedCount: 1, remaining: 1 });
    const left = await listQueuedAttendance(10);
    expect(left).toHaveLength(1);
    expect(left[0].clientQueueId).toBe(queued[1].clientQueueId);
  });

  it('dispatches V632 seating, OMR, explainer, trends, moderation, and bridge endpoints', async () => {
    mockApi.post.mockResolvedValue({ data: { ok: true } });
    mockApi.get.mockResolvedValue({ data: [] });
    mockApi.patch.mockResolvedValue({ data: { linked: true } });

    await educationService.autoAssignSeating(3, 50, { roomsCsv: 'Hall-A,Hall-B', seatsPerRoom: 30 });
    expect(mockApi.post).toHaveBeenCalledWith(
      '/education/institutions/3/examinations/50/seating/auto-assign',
      { roomsCsv: 'Hall-A,Hall-B', seatsPerRoom: 30 },
    );

    await educationService.evaluateOmrBatch(3, 50, { answerKey: { '1': 'A' }, sheets: [] });
    expect(mockApi.post).toHaveBeenCalledWith(
      '/education/institutions/3/examinations/50/omr-evaluate',
      { answerKey: { '1': 'A' }, sheets: [] },
    );

    await educationService.explainReportCard(3, 7, 11, { notifyParents: true });
    expect(mockApi.post).toHaveBeenCalledWith(
      '/education/institutions/3/students/7/report-cards/11/explain',
      { notifyParents: true },
    );

    await educationService.reportsTrends(3, 30);
    expect(mockApi.get).toHaveBeenCalledWith('/education/institutions/3/reports/trends', {
      params: { days: 30 },
    });

    await educationService.linkTransportToSchoolBus(3, 12, 444);
    expect(mockApi.patch).toHaveBeenCalledWith(
      '/education/institutions/3/campus/transport/routes/12/schoolbus-link',
      { schoolbusRouteId: 444 },
    );

    await educationService.linkListingToCommerce(3, 15, 888);
    expect(mockApi.patch).toHaveBeenCalledWith(
      '/education/institutions/3/marketplace/listings/15/commerce-link',
      { commerceProductId: 888 },
    );

    await educationService.createModerationReport({
      targetType: 'NETWORK_POST',
      targetId: 19,
      reason: 'Spam',
    });
    expect(mockApi.post).toHaveBeenCalledWith('/education/moderation/reports', {
      targetType: 'NETWORK_POST',
      targetId: 19,
      reason: 'Spam',
    });

    expect(educationService.seatingChartPdfUrl(3, 50)).toBe(
      'https://api.manacommunity.test/api/education/institutions/3/examinations/50/seating/pdf',
    );
  });
});
