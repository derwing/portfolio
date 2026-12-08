import { TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { PrivacyNoticeComponent } from './privacy-notice.component';

describe('PrivacyNoticeComponent', () => {
  it('muestra el texto de la clave chat.privacy', async () => {
    await TestBed.configureTestingModule({
      imports: [PrivacyNoticeComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    }).compileComponents();
    const fixture = TestBed.createComponent(PrivacyNoticeComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('chat.privacy');
  });
});
