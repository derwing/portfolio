import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-suggestion-chips',
  imports: [TranslateModule],
  templateUrl: './suggestion-chips.component.html',
  styleUrl: './suggestion-chips.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SuggestionChipsComponent {
  readonly chipSelected = output<string>();

  protected readonly chipKeys = ['chat.chips.0', 'chat.chips.1', 'chat.chips.2', 'chat.chips.3'] as const;

  protected readonly icons = ['pi-star', 'pi-code', 'pi-briefcase', 'pi-download'] as const;
  private readonly translate = inject(TranslateService);

  protected select(key: string): void {
    this.chipSelected.emit(this.translate.instant(key));
  }
}
