import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';

import { avatarFor } from '../../shared/utils/post-display';
import { MasterDataService } from '../master-data/master-data.service';
import { PlayerProfileService } from '../playerprofile/playerprofile.service';
import { TeamService } from '../team/team.service';
import { TeamMemberService } from '../teammember/teammember.service';
import { UserService } from '../user/user.service';

export interface RankInfo {
  code: string;
  name: string;
}

export interface PlayerTeam {
  id: string;
  name: string;
  logo?: string;
  isCaptain: boolean;
}

export interface PlayerSummary {
  id: string;
  username: string;
  name: string;
  avatar: string;
  /** false khi user chưa tạo hồ sơ cầu thủ (ví dụ tài khoản quản trị). */
  hasProfile: boolean;
  bio: string;
  isPrivate: boolean;
  followers: number;
  following: number;
  rank?: RankInfo;
  elo?: number;
  matchesPlayed: number;
  matchesWon: number;
  teams: PlayerTeam[];
}

export interface TeamMemberSummary {
  id: string;
  userId?: string;
  name: string;
  username: string;
  avatar: string;
  isCaptain: boolean;
  jerseyNumber?: number;
}

export interface TeamSummary {
  id: string;
  name: string;
  logo?: string;
  description: string;
  area: string;
  homePitch?: string;
  rank?: RankInfo;
  elo?: number;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  fairPlay?: number;
  members: TeamMemberSummary[];
}

function orElse<T>(source: Observable<any>, fallback: T): Observable<any> {
  return source.pipe(catchError(() => of(fallback)));
}

/** Ghép hồ sơ, hạng và đội bóng từ nhiều API để hiển thị trang cầu thủ và trang đội. */
@Injectable({ providedIn: 'root' })
export class PlayerSummaryService {
  private users = inject(UserService);
  private profiles = inject(PlayerProfileService);
  private masterData = inject(MasterDataService);
  private teams = inject(TeamService);
  private members = inject(TeamMemberService);

  /** null nếu không có user này. */
  getPlayer(userId: string): Observable<PlayerSummary | null> {
    return forkJoin({
      user: orElse(this.users.getById(userId), null),
      profile: orElse(this.profiles.getByUserId(userId), null),
      ranks: orElse(this.masterData.getRanks(), []),
      members: orElse(this.members.getAll(), []),
      teams: orElse(this.teams.getAll(), []),
    }).pipe(map(({ user, profile, ranks, members, teams }) => user && {
      id: userId,
      username: user.username || '',
      name: profile?.name || user.username || '',
      avatar: avatarFor(user.username),
      hasProfile: !!profile,
      bio: profile?.bio || '',
      isPrivate: !!profile?.isPrivate,
      followers: profile?.followersCount || 0,
      following: profile?.followingCount || 0,
      rank: findRank(ranks, profile?.rankId),
      elo: profile?.eloScore ?? undefined,
      matchesPlayed: profile?.matchesPlayed || 0,
      matchesWon: profile?.matchesWon || 0,
      teams: profile ? teamsOf(profile.id, members, teams) : [],
    }));
  }

  /** null nếu không có đội này. */
  getTeam(teamId: string): Observable<TeamSummary | null> {
    return forkJoin({
      team: orElse(this.teams.getById(teamId), null),
      ranks: orElse(this.masterData.getRanks(), []),
      members: orElse(this.members.getAll(), []),
      profiles: orElse(this.profiles.getAll(), []),
      users: orElse(this.users.getAll(), []),
    }).pipe(map(({ team, ranks, members, profiles, users }) => !team || team.isDeleted ? null : {
      id: teamId,
      name: team.name || '',
      logo: team.logo,
      description: team.description || '',
      area: [team.district, team.city].filter(Boolean).join(', '),
      homePitch: team.homePitch,
      rank: findRank(ranks, team.rankId),
      elo: team.eloScore ?? undefined,
      matches: team.totalMatches || 0,
      wins: team.wins || 0,
      draws: team.draws || 0,
      losses: team.losses || 0,
      fairPlay: team.fairPlayRating ?? undefined,
      members: members
        .filter((m: any) => m.teamId === teamId && !m.isDeleted)
        .map((m: any) => {
          const profile = profiles.find((p: any) => p.id === m.playerId);
          const username = users.find((u: any) => u.id === profile?.userId)?.username || '';
          return {
            id: m.id,
            userId: profile?.userId,
            name: profile?.name || username || 'Unknown',
            username,
            avatar: avatarFor(username),
            isCaptain: m.role === 'captain',
            jerseyNumber: m.jerseyNumber ?? undefined,
          };
        })
        .sort((a: TeamMemberSummary, b: TeamMemberSummary) => Number(b.isCaptain) - Number(a.isCaptain)),
    }));
  }
}

function findRank(ranks: any[], rankId?: string): RankInfo | undefined {
  const rank = ranks.find(r => r.id === rankId);
  return rank && { code: rank.code, name: rank.name };
}

function teamsOf(profileId: string, members: any[], teams: any[]): PlayerTeam[] {
  return members
    .filter(m => m.playerId === profileId && !m.isDeleted)
    .map(m => ({ member: m, team: teams.find(t => t.id === m.teamId && !t.isDeleted) }))
    .filter(({ team }) => team)
    .map(({ member, team }) => ({
      id: team.id, name: team.name, logo: team.logo, isCaptain: member.role === 'captain',
    }));
}
