import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { LANGUAGE_STORAGE_KEY } from '../../../../services/language';
import { StorageService } from '../../../../services/storage.service';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { LanguageSwitcherComponent } from './language-switcher.component';

describe('LanguageSwitcherComponent', () => {
  let fixture: ComponentFixture<LanguageSwitcherComponent>;
  let translate: TranslateService;
  let storage: jasmine.SpyObj<StorageService>;

  beforeEach(async () => {
    storage = jasmine.createSpyObj<StorageService>('StorageService', ['saveData', 'getData']);
    await TestBed.configureTestingModule({
      imports: [LanguageSwitcherComponent, ...TESTING_IMPORTS],
      providers: [...TESTING_PROVIDERS, { provide: StorageService, useValue: storage }]
    }).compileComponents();
    translate = TestBed.inject(TranslateService);
    translate.use('en');
    fixture = TestBed.createComponent(LanguageSwitcherComponent);
    fixture.detectChanges();
  });

  function select(): HTMLSelectElement {
    return fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  }

  it('ofrece los tres idiomas del sitio con el actual seleccionado', () => {
    const values = Array.from(select().options).map((o) => o.value);
    expect(values).toEqual(['en', 'es', 'fr']);
    expect(select().value).toBe('en');
  });

  it('cambia el idioma y lo guarda con la clave que lee el sitio clásico', () => {
    select().value = 'es';
    select().dispatchEvent(new Event('change'));
    expect(translate.currentLang).toBe('es');
    expect(storage.saveData).toHaveBeenCalledWith(LANGUAGE_STORAGE_KEY, 'es');
  });

  it('refleja un cambio de idioma hecho fuera del selector', () => {
    translate.use('fr');
    fixture.detectChanges();
    expect(select().value).toBe('fr');
  });

  it('tiene una etiqueta accesible', () => {
    expect(fixture.nativeElement.querySelector('label')?.textContent).toContain('chat.language.label');
  });
});
