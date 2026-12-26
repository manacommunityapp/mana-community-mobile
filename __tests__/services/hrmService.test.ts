import api from '@/services/apiClient';
import { hrmService } from '@/services/hrmService';

jest.mock('@/services/apiClient', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('HRM mobile service routes & selfie punch parity', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('routes leave types, onboarding, offboarding, and expense submit to exact backend paths', async () => {
    const getMock = api.get as jest.Mock;
    const postMock = api.post as jest.Mock;
    getMock.mockResolvedValue({ data: [] });
    postMock.mockResolvedValue({ data: { id: 1 } });

    await hrmService.getLeaveTypes(10);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/leaves/organizations/10/leave-types');

    await hrmService.getOnboardingTasks(10, 42);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/organizations/10/onboarding/employees/42/tasks');

    await hrmService.getOffboardingTasks(10, 42);
    expect(getMock).toHaveBeenCalledWith('/v1/hr/organizations/10/offboarding/employees/42/tasks');

    await hrmService.submitExpenseClaim(10, 99);
    expect(postMock).toHaveBeenCalledWith('/v1/hr/expenses/organizations/10/claims/99/submit', {});

    await hrmService.checkIn(10, {
      latitude: 12.9716,
      longitude: 77.5946,
      source: 'SELFIE',
      selfieMediaId: 'media-selfie-1',
    });
    expect(postMock).toHaveBeenCalledWith('/v1/hr/attendance/check-in?orgId=10', {
      latitude: 12.9716,
      longitude: 77.5946,
      source: 'SELFIE',
      selfieMediaId: 'media-selfie-1',
    });
  });

  // [call, verb, address, body, query values]. Each matches the server's HR controllers.
  type Case = [string, () => Promise<unknown>, 'get' | 'post' | 'put' | 'patch', unknown[]];
  const orgOnly = { params: { orgId: 10 } };
  const cases: Case[] = [
    ['profile update', () => hrmService.updateMyProfile(10, { phone: '1' }), 'patch', ['/v1/hr/organizations/10/employees/me', { phone: '1' }]],
    ['goals', () => hrmService.getGoals(10, 42), 'get', ['/v1/hr/performance/employees/42/goals', { params: { orgId: '10' } }]],
    ['goals of a cycle', () => hrmService.getGoals(10, 42, 5), 'get', ['/v1/hr/performance/employees/42/goals', { params: { orgId: '10', cycleId: '5' } }]],
    ['goal progress', () => hrmService.updateGoalProgress(10, 7, 50), 'patch', ['/v1/hr/performance/goals/7/progress', null, { params: { orgId: 10, achievementPercent: 50 } }]],
    ['self appraisal', () => hrmService.submitSelfAppraisal(10, 42, 5, 4, 'Good'), 'post', ['/v1/hr/performance/employees/42/self-appraisal', null, { params: { orgId: 10, cycleId: 5, rating: 4, comments: 'Good' } }]],
    ['OKRs', () => hrmService.getOkrs(10, 42), 'get', ['/v1/hr/performance/employees/42/okrs', orgOnly]],
    ['new OKR', () => hrmService.createOkr(10, { employeeId: 42, objective: 'Grow', keyResults: [] }), 'post', ['/v1/hr/performance/organizations/10/okrs', { employeeId: 42, objective: 'Grow', keyResults: [] }]],
    ['key result', () => hrmService.updateKeyResult(10, 8, 75), 'patch', ['/v1/hr/performance/key-results/8/progress', null, { params: { orgId: 10, progressPercent: 75, currentValue: undefined } }]],
    ['feedback', () => hrmService.submitFeedback(10, 9, { overallRating: 4 }), 'post', ['/v1/hr/performance/feedback-requests/9/respond', { overallRating: 4 }, orgOnly]],
    ['enrollments', () => hrmService.getMyEnrollments(10, 42), 'get', ['/v1/hr/learning/employees/42/enrollments', orgOnly]],
    ['certifications', () => hrmService.getMyCertifications(10, 42), 'get', ['/v1/hr/learning/employees/42/certifications', orgOnly]],
    ['career path', () => hrmService.getCareerPath(10, 42), 'get', ['/v1/hr/learning/employees/42/career-path', orgOnly]],
    ['alerts', () => hrmService.getComplianceAlerts(10), 'get', ['/v1/hr/compliance/organizations/10/alerts']],
    ['generate alerts', () => hrmService.generateComplianceAlerts(10), 'post', ['/v1/hr/compliance/organizations/10/alerts/generate']],
    ['acknowledge alert', () => hrmService.acknowledgeAlert(10, 3), 'put', ['/v1/hr/compliance/organizations/10/alerts/3/acknowledge']],
    ['dismiss alert', () => hrmService.dismissAlert(10, 3), 'put', ['/v1/hr/compliance/organizations/10/alerts/3/dismiss']],
    ['resolve alert', () => hrmService.resolveComplianceAlert(10, 3), 'put', ['/v1/hr/compliance/organizations/10/alerts/3/resolve']],
    ['analytics dashboard', () => hrmService.getHrAnalyticsDashboard(10), 'get', ['/v1/hr/analytics/organizations/10/dashboard']],
    ['department breakdown', () => hrmService.getDepartmentBreakdown(10), 'get', ['/v1/hr/analytics/organizations/10/department-breakdown']],
    ['workforce metrics', () => hrmService.getWorkforceMetrics(10), 'get', ['/v1/hr/analytics/organizations/10/workforce-metrics']],
    ['accept for a shift', () => hrmService.respondToPoolApplication(10, 2, 6, 'accept'), 'put', ['/api/v1/mw/pool/10/listings/2/applications/6', { decision: 'ACCEPTED', employerNote: undefined }]],
    ['reject for a shift', () => hrmService.respondToPoolApplication(10, 2, 6, 'reject', 'Full'), 'put', ['/api/v1/mw/pool/10/listings/2/applications/6', { decision: 'REJECTED', employerNote: 'Full' }]],
  ];

  it.each(cases)('sends what the server reads: %s', async (_name, call, verb, expected) => {
    const send = api[verb] as jest.Mock;
    send.mockResolvedValue({ data: {} });
    await call();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]).toEqual(expected);
  });
});
