import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { SuggestionChipsComponent } from './suggestion-chips.component';

describe('SuggestionChipsComponent', () => {
  let fixture: ComponentFixture<SuggestionChipsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SuggestionChipsComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', {
      chat: { chips: { '0': 'Uno', '1': 'Dos', '2': 'Tres', '3': 'Cuatro' } }
    });
    translate.use('es');
    fixture = TestBed.createComponent(SuggestionChipsComponent);
    fixture.detectChanges();
  });

  it('muestra cuatro botones', () => {
    expect(fixture.nativeElement.querySelectorAll('button.chip').length).toBe(4);
  });

  it('emite el texto del chip al hacer clic', () => {
    const emitted: string[] = [];
    fixture.componentInstance.chipSelected.subscribe((t) => emitted.push(t));
    fixture.nativeElement.querySelectorAll('button.chip')[3].click();
    expect(emitted).toEqual(['Cuatro']);
  });
});
