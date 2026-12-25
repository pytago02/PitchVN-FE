import { Component, OnInit } from '@angular/core';
import { RouterOutlet, RouterModule } from '@angular/router';
import { CommonModule } from '@angular/common';
import { PopoverModule } from 'primeng/popover';
import { ThemeService } from '../../services/theme/theme.service';
import { AuthService } from '../../services/auth/auth.service';

import { ComposeDialogComponent } from '../../shared/components/compose-dialog/compose-dialog.component';
import { DeletePostDialogComponent } from '../../shared/components/delete-post-dialog/delete-post-dialog.component';
import { MediaViewerComponent } from '../../shared/components/media-viewer/media-viewer.component';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';

@Component({
  selector: 'app-player-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterModule, PopoverModule, DialogModule, ToastModule, MediaViewerComponent, ComposeDialogComponent, DeletePostDialogComponent],
  templateUrl: './player-layout.component.html',
  styleUrls: ['./player-layout.component.css']
})
export class PlayerLayoutComponent {
  constructor(
    public themeService: ThemeService,
    public authService: AuthService
  ) { }
}
