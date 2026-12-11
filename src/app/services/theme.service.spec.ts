import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should store the dark mode flag when switching theme', () => {
    service.switchTheme('lara-dark', true);
    expect(service.darkMode).toBeTrue();
    service.switchTheme('lara-light', false);
    expect(service.darkMode).toBeFalse();
  });
});
