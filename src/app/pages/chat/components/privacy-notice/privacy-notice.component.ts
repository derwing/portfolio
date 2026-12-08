import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-privacy-notice',
  imports: [TranslateModule],
  templateUrl: './privacy-notice.component.html',
  styleUrl: './privacy-notice.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PrivacyNoticeComponent {}
