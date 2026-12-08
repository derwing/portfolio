import { TestBed } from '@angular/core/testing';
import { NavbarComponent } from './shared/navbar/navbar.component';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../testing/testing-providers';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    document.body.id = 'body';
    localStorage.clear();
    await TestBed.configureTestingModule({
      declarations: [AppComponent, NavbarComponent],
      imports: TESTING_IMPORTS,
      providers: TESTING_PROVIDERS
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
    document.body.classList.remove('dark-mode');
    document.body.removeAttribute('id');
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it(`should have as title 'portfolio'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.title).toEqual('portfolio');
  });

  it('should render the navbar', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-navbar')).not.toBeNull();
  });

  it('should enable dark mode when the stored theme is lara-dark', () => {
    localStorage.setItem('themeMode', 'lara-dark');
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance.darkModeStatus).toBeTrue();
    expect(document.body.classList.contains('dark-mode')).toBeTrue();
  });
});
