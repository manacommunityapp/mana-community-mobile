import api from './apiClient';

// ── Types ────────────────────────────────────────────────────────

export interface SportsAdminDashboardStats {
  dataAvailable: boolean;
  totalTournaments: number | null;
  activeTournaments: number | null;
  liveMatches: number | null;
  totalTeams: number | null;
  totalPlayers: number | null;
  upcomingMatches: number | null;
}

export interface TournamentSummary {
  id: number;
  name: string;
  sport: string;
  status: string;
  format: string;
  teamsRegistered: number;
  maxTeams: number;
  startDate: string;
  endDate?: string;
  registrationDeadline?: string;
}

export interface MatchSummary {
  id: number;
  tournamentName: string;
  teamA: string;
  teamB: string;
  sport: string;
  status: string;
  scheduledAt: string;
  venue?: string;
  scoreA?: string;
  scoreB?: string;
}

export interface SportsAnalyticsData {
  tournamentsBySport: { sport: string; count: number }[];
  matchesByStatus: { status: string; count: number }[];
  topPlayers: { name: string; wins: number; rating: number }[];
  participationTrend: { month: string; players: number }[];
  sportPopularity: { sport: string; matches: number; players: number }[];
}

export interface VenueInfo {
  id: number;
  name: string;
  type?: string;
  capacity?: number;
  location?: string;
  isAvailable: boolean;
}

// ── Backend response types ──────────────────────────────────────

interface DashboardStatsDto {
  totalTournaments?: number;
  activeTournaments?: number;
  totalMatches?: number;
  liveMatchesCount?: number;
  totalTeams?: number;
  totalPlayers?: number;
  upcomingMatches?: number;
  openRegistrations?: number;
}

interface AdminOverviewResponse {
  tournaments?: any[];
  events?: any[];
  totalTournaments?: number;
  activeTournaments?: number;
}

interface AnalyticsOverviewResponse {
  totalTournaments?: number;
  totalMatches?: number;
  totalPlayers?: number;
  totalTeams?: number;
  sportDistribution?: Record<string, number>;
  statusDistribution?: Record<string, number>;
}

// ── Service ─────────────────────────────────────────────────────

export const sportsAdminService = {
  async getDashboardStats(): Promise<SportsAdminDashboardStats> {
    try {
      const [dashRes, overviewRes] = await Promise.all([
        api.get<DashboardStatsDto>('/sports/dashboard/stats'),
        api.get<AdminOverviewResponse & Partial<AnalyticsOverviewResponse>>('/sports/admin/overview').catch(() => null),
      ]);
      const d = dashRes.data;
      const o = overviewRes?.data;
      return {
        dataAvailable: true,
        totalTournaments: d.totalTournaments ?? o?.totalTournaments ?? null,
        activeTournaments: d.activeTournaments ?? o?.activeTournaments ?? null,
        liveMatches: d.liveMatchesCount ?? null,
        totalTeams: d.totalTeams ?? o?.totalTeams ?? null,
        totalPlayers: d.totalPlayers ?? o?.totalPlayers ?? null,
        upcomingMatches: d.upcomingMatches ?? null,
      };
    } catch {
      return {
        dataAvailable: false,
        totalTournaments: null,
        activeTournaments: null,
        liveMatches: null,
        totalTeams: null,
        totalPlayers: null,
        upcomingMatches: null,
      };
    }
  },

  async getTournaments(sport?: string, status?: string): Promise<TournamentSummary[]> {
    try {
      let rawList: any[] = [];
      try {
        const commRes = await api.get<any>('/tournaments/community');
        rawList = Array.isArray(commRes.data) ? commRes.data : (commRes.data?.content || []);
      } catch {}

      if (rawList.length === 0) {
        try {
          const allRes = await api.get<any>('/tournaments/all');
          rawList = Array.isArray(allRes.data) ? allRes.data : (allRes.data?.content || []);
        } catch {}
      }

      if (rawList.length === 0) {
        const res = await api.get<{ content: any[] }>('/sports/tournaments', {
          params: { sport, status, page: 0, size: 50 },
        });
        rawList = Array.isArray(res.data) ? res.data : (res.data?.content || []);
      }

      let filtered = rawList;
      if (sport) filtered = filtered.filter((t: any) => (t.sport || t.sportType || '').toUpperCase().includes(sport.toUpperCase()));
      if (status) filtered = filtered.filter((t: any) => (t.status || t.registrationStatus || '').toUpperCase() === status.toUpperCase());

      return filtered.map(t => ({
        id: t.id,
        name: t.name || t.title || '',
        sport: t.sport || t.sportType || '',
        status: t.status || t.registrationStatus || '',
        format: t.format || t.tournamentFormat || '',
        teamsRegistered: t.registeredTeams ?? t.teamsCount ?? 0,
        maxTeams: t.maxTeams ?? 0,
        startDate: t.startDate || t.eventDateStart || '',
        endDate: t.endDate || t.eventDateEnd,
        registrationDeadline: t.registrationDeadline || t.registrationDateEnd,
      }));
    } catch {
      return [];
    }
  },

  async getMatches(status?: string): Promise<MatchSummary[]> {
    try {
      const res = await api.get<{ content: any[] }>('/sports/matches', {
        params: { status, page: 0, size: 50 },
      });
      const matches = Array.isArray(res.data) ? res.data : (res.data?.content || []);
      return matches.map(m => ({
        id: m.id,
        tournamentName: m.tournamentName || m.tournament?.name || '',
        teamA: m.teamAName || m.teamA?.name || '',
        teamB: m.teamBName || m.teamB?.name || '',
        sport: m.sport || m.sportType || '',
        status: m.status || '',
        scheduledAt: m.scheduledAt || m.matchDate || '',
        venue: m.venue?.name || m.venueName || '',
        scoreA: m.scoreA?.toString(),
        scoreB: m.scoreB?.toString(),
      }));
    } catch {
      return [];
    }
  },

  async getLiveMatches(): Promise<MatchSummary[]> {
    try {
      const res = await api.get<any>('/sports/matches/live');
      const matches = Array.isArray(res.data) ? res.data : (res.data?.content || []);
      return matches.map((m: any) => ({
        id: m.id,
        tournamentName: m.tournamentName || '',
        teamA: m.teamAName || '',
        teamB: m.teamBName || '',
        sport: m.sport || '',
        status: 'LIVE',
        scheduledAt: m.scheduledAt || '',
        venue: m.venueName || '',
        scoreA: m.scoreA?.toString(),
        scoreB: m.scoreB?.toString(),
      }));
    } catch {
      return [];
    }
  },

  async getAnalytics(): Promise<SportsAnalyticsData> {
    try {
      const res = await api.get<AnalyticsOverviewResponse>('/sports/analytics');
      const data = res.data;

      const tournamentsBySport = data.sportDistribution
        ? Object.entries(data.sportDistribution).map(([sport, count]) => ({
            sport: formatSport(sport),
            count: count as number,
          }))
        : [];

      const matchesByStatus = data.statusDistribution
        ? Object.entries(data.statusDistribution).map(([status, count]) => ({
            status: formatStatus(status),
            count: count as number,
          }))
        : [];

      return {
        tournamentsBySport,
        matchesByStatus,
        topPlayers: data.topPlayers ?? [],
        participationTrend: data.participationTrend ?? [],
        sportPopularity: data.sportPopularity ?? [],
      };
    } catch {
      return {
        tournamentsBySport: [],
        matchesByStatus: [],
        topPlayers: [],
        participationTrend: [],
        sportPopularity: [],
      };
    }
  },

  async getVenues(): Promise<VenueInfo[]> {
    try {
      const res = await api.get<any[]>('/venues');
      return res.data.map(v => ({
        id: v.id,
        name: v.name || '',
        type: v.type || v.venueType || '',
        capacity: v.capacity,
        location: v.location || v.address || '',
        isAvailable: v.isAvailable ?? v.active ?? true,
      }));
    } catch {
      return [];
    }
  },

  async updateMatchStatus(matchId: number, status: string): Promise<void> {
    await api.put(`/sports/matches/${matchId}/status`, { status });
  },
};

function formatSport(sport: string): string {
  return sport.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
}

function formatStatus(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');
}
