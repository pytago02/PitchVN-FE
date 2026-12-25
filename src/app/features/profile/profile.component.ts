import { Component, signal, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { ThemeService } from '../../services/theme/theme.service';
import { AuthService } from '../../services/auth/auth.service';

// PrimeNG Standalone Modules
import { MessageService } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { Select } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { ChartModule } from 'primeng/chart';
import { PopoverModule } from 'primeng/popover';
import { AvatarModule } from 'primeng/avatar';
import { DrawerModule } from 'primeng/drawer';
import { SkeletonModule } from 'primeng/skeleton';
import { MultiSelectModule } from 'primeng/multiselect';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { MasterDataService } from '../../services/master-data/master-data.service';
import { PlayerProfileService } from '../../services/playerprofile/playerprofile.service';
import { ProvinceService, Province } from '../../services/provinces/province-service';

import { UserPostsComponent } from '../../shared/components/user-posts/user-posts.component';

import {
  MOCK_PROFILE,
  MOCK_ACHIEVEMENTS,
  PlayerProfile,
  ProfileAchievement
} from './mock-profile.data';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [
    CommonModule, FormsModule, DialogModule, Select, MultiSelectModule, InputTextModule,
    ChartModule, PopoverModule, AvatarModule, UserPostsComponent, DrawerModule, SkeletonModule
  ],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css']
})
export class ProfileComponent implements OnInit {
  // ── States (Signals) ──────────────────────────────────────
  isOwner = false;
  profile = signal<PlayerProfile | null>(null);
  achievements = signal<ProfileAchievement[]>(MOCK_ACHIEVEMENTS);
  isLoading = signal<boolean>(true);
  errorMessage = signal<string>('');
  provinces = signal<Province[]>([]);
  districts = signal<any[]>([]);

  activeTab = signal<'posts' | 'stats'>('posts');
  showEditDialog = signal<boolean>(false);
  isDrawerOpen = false;

  chartPlugins = [ChartDataLabels];

  constructor(
    private messageService: MessageService,
    private route: ActivatedRoute,
    private router: Router,
    private playerProfileService: PlayerProfileService,
    private location: Location,
    private titleService: Title,
    public themeService: ThemeService,
    public authService: AuthService,
    private masterDataService: MasterDataService,
    private provinceService: ProvinceService
  ) { }

  ngOnInit() {
    const user = this.authService.currentUserValue;
    if (!user) {
      this.router.navigate(['/login']);
      return;
    }

    this.masterDataService.getPositions().subscribe(data => this.positionOptions = data);
    this.masterDataService.getFoots().subscribe(data => this.footOptions = data);

    this.provinceService.showAllDivisions('v1', 2).subscribe({
      next: (data) => {
        this.provinces.set(data);
      }
    });

    this.isLoading.set(true);
    this.playerProfileService.getByUserId(user.id).subscribe({
      next: (p: any) => {
        if (p) {
          const mappedProfile: PlayerProfile = {
            id: p.id || '',
            name: p.name || user.name || (user as any).username || 'Người dùng mới',
            handle: p.name ? p.name.toLowerCase().replace(/\s/g, '') : 'user',
            avatar: p.avatar || 'https://i.pravatar.cc/150',
            coverPhoto: p.coverPhoto || 'https://images.unsplash.com/photo-1551280857-2b9bbe5240f5?auto=format&fit=crop&q=80&w=1000',
            bio: p.bio || 'Chưa có tiểu sử',
            followersCount: p.followersCount || 0,
            followingCount: p.followingCount || 0,
            preferredPosition: p.preferredPosition || 'Linh hoạt',
            preferredFoot: p.preferredFoot || 'Hai chân',
            isPrivate: p.isPrivate || false,
            province: p.provinceId ? p.provinceId : (p.province || 'Hà Nội'),
            socialLinks: (typeof p.socialLinks === 'string') ? JSON.parse(p.socialLinks) : (p.socialLinks || {}),
            stats: {
              matches: p.matchesPlayed || 0,
              won: p.matchesWon || 0,
              drawn: 0,
              lost: (p.matchesPlayed || 0) - (p.matchesWon || 0),
              goals: 0,
              assists: 0,
              yellowCards: 0,
              redCards: 0,
              elo: p.eloScore || 1000,
              rankTier: p.rankTier || 'C',
              winRate: p.matchesPlayed ? Math.round(((p.matchesWon || 0) / p.matchesPlayed) * 100) : 0
            },
            eloHistory: [1000, 1005, 1010, 995, 1005, p.eloScore || 1000]
          };
          this.profile.set(mappedProfile);
        } else {
          this.router.navigate(['/setup-profile']);
        }
        this.isLoading.set(false);
      },
      error: () => {
        this.router.navigate(['/setup-profile']);
        this.isLoading.set(false);
      }
    });
  }

  toggleTheme() {
    this.themeService.toggleTheme();
  }

  // ── Form Model Fields ─────────────────────────────────────
  editName = '';
  editBio = '';
  editPosition: string[] = [];
  editFoot: PlayerProfile['preferredFoot'] = 'Hai chân';
  editIsPrivate = false;
  editFb = '';
  editInsta = '';
  editZalo = '';
  editProvinceObj: any = null;
  editDistrictObj: any = null;

  getDisplayPosition(): string {
    const pos = this.profile()?.preferredPosition;
    if (Array.isArray(pos)) return pos.join(', ');
    return typeof pos === 'string' ? pos : 'Chưa cập nhật';
  }

  // ── Dropdown Select Options ───────────────────────────────
  positionOptions: any[] = [];

  footOptions: any[] = [];
  privacyOptions = [
    { label: 'Công khai (Mọi người có thể xem)', value: false },
    { label: 'Riêng tư (Chỉ người theo dõi)', value: true }
  ];

  // ── Dialog Handlers ───────────────────────────────────────
  openEditDialog() {
    const current = this.profile();
    if (!current) return;
    this.editName = current.name || '';
    this.editBio = current.bio || '';
    this.editPosition = Array.isArray(current.preferredPosition) ? current.preferredPosition : (current.preferredPosition ? current.preferredPosition.split(',').map(s => s.trim()) : []);
    this.editFoot = current.preferredFoot || 'Hai chân';
    this.editIsPrivate = current.isPrivate || false;
    this.editFb = current.socialLinks.facebook || '';
    this.editInsta = current.socialLinks.instagram || '';
    this.editZalo = current.socialLinks.zalo || '';
    
    // Parse the province string to prefill the dropdowns
    const provStr = current.province || 'Hà Nội';
    const parts = provStr.split(',').map(p => p.trim());
    const provinceName = parts.length > 1 ? parts[1] : parts[0];
    const districtName = parts.length > 1 ? parts[0] : null;

    const matchedProv = this.provinces().find(p => p.name === provinceName) || this.provinces()[0];
    this.editProvinceObj = matchedProv || null;
    this.districts.set(matchedProv?.districts || []);
    
    if (districtName && this.editProvinceObj) {
      this.editDistrictObj = this.editProvinceObj.districts?.find((d: any) => d.name === districtName) || null;
    } else {
      this.editDistrictObj = null;
    }

    this.showEditDialog.set(true);
  }

  onEditProvinceChange() {
    this.editDistrictObj = null;
    this.districts.set(this.editProvinceObj?.districts || []);
  }

  closeEditDialog() {
    this.showEditDialog.set(false);
  }

  saveProfileChanges() {
    const current = this.profile();
    if (!current) {
      this.closeEditDialog();
      return;
    }
    
    this.isLoading.set(true);
    
    const socialLinksJson = JSON.stringify({
      facebook: this.editFb || undefined,
      instagram: this.editInsta || undefined,
      zalo: this.editZalo || undefined
    });

    const finalProvinceStr = this.editDistrictObj 
      ? `${this.editDistrictObj.name}, ${this.editProvinceObj?.name}`
      : (this.editProvinceObj?.name || 'Hà Nội');

    const updateData = {
      name: this.editName,
      bio: this.editBio,
      positionIds: this.editPosition,
      footId: this.editFoot,
      isPrivate: this.editIsPrivate,
      province: finalProvinceStr,
      socialLinks: socialLinksJson
    };

    this.playerProfileService.update(current.id, updateData).subscribe({
      next: () => {
        this.profile.update(c => {
          if (!c) return c;
          return {
            ...c,
            name: this.editName,
            bio: this.editBio,
            positionIds: this.editPosition,
            footId: this.editFoot,
            isPrivate: this.editIsPrivate,
            province: finalProvinceStr,
            socialLinks: {
              facebook: this.editFb || undefined,
              instagram: this.editInsta || undefined,
              zalo: this.editZalo || undefined
            }
          };
        });
        this.isLoading.set(false);
        this.closeEditDialog();
        this.messageService.add({ severity: 'success', summary: 'Đã lưu', detail: 'Trang cá nhân đã được cập nhật.', life: 2500 });
      },
      error: (err) => {
        this.isLoading.set(false);
        console.error('Lỗi khi cập nhật profile', err);
        this.messageService.add({ severity: 'error', summary: 'Lỗi', detail: 'Không thể cập nhật trang cá nhân. Vui lòng thử lại.', life: 3000 });
        this.closeEditDialog();
      }
    });
  }

  // ── PrimeNG Chart Helpers ─────────────────────────────────
  getChartData(history: number[]) {
    const documentStyle = getComputedStyle(document.documentElement);
    const primaryColor = documentStyle.getPropertyValue('--brand-primary').trim() || '#22c55e';
    const primaryColorLight = primaryColor + '30';

    return {
      labels: ['Trận -9', 'Trận -8', 'Trận -7', 'Trận -6', 'Trận -5', 'Trận -4', 'Trận -3', 'Trận -2', 'Trận -1', 'Hiện tại'],
      datasets: [
        {
          label: 'Điểm ELO',
          data: history,
          fill: true,
          borderColor: primaryColor,
          backgroundColor: primaryColorLight,
          tension: 0.4,
          pointRadius: 4,
          pointBackgroundColor: documentStyle.getPropertyValue('--surface-bg').trim() || '#ffffff',
          pointBorderColor: primaryColor,
          pointBorderWidth: 2
        }
      ]
    };
  }

  getChartOptions(history: number[]): any {
    const documentStyle = getComputedStyle(document.documentElement);
    const minElo = Math.min(...history) || 1000;
    const maxElo = Math.max(...history) || 1500;
    const offset = (maxElo - minElo) * 0.1; // Add some padding

    return {
      maintainAspectRatio: false,
      aspectRatio: 3.6,
      layout: {
        padding: {
          top: 20
        }
      },
      plugins: {
        legend: {
          display: false
        },
        datalabels: {
          align: 'top',
          anchor: 'end',
          color: () => getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim() || '#1f2937',
          font: {
            weight: 'bold',
            size: 11
          },
          formatter: (value: any) => value
        },
        tooltip: {
          callbacks: {
            label: function (context: any) {
              return 'ELO: ' + context.raw;
            }
          }
        }
      },
      scales: {
        x: {
          display: false,
        },
        y: {
          suggestedMin: Math.max(0, minElo - offset),
          suggestedMax: maxElo + offset,
          display: false
        }
      }
    };
  }
}

