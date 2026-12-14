import { TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { PrivacyNoticeComponent } from './privacy-notice.component';

describe('PrivacyNoticeComponent', () => {
  it('muestra el aviso en dos líneas con la advertencia en negrita', async () => {
    await TestBed.configureTestingModule({
      imports: [PrivacyNoticeComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    }).compileComponents();
    const fixture = TestBed.createComponent(PrivacyNoticeComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const lines = el.querySelectorAll('.privacy-notice__line');
    expect(lines.length).toBe(2);
    expect(lines[0]?.textContent).toContain('chat.privacy.intro');
    expect(lines[1]?.textContent).toContain('chat.privacy.data');
    expect(el.querySelector('strong')?.textContent).toContain('chat.privacy.warning');
  });
});
