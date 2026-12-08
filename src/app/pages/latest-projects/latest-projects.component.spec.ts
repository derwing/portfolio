import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../testing/testing-providers';
import { LatestProjectsComponent } from './latest-projects.component';

describe('LatestProjectsComponent', () => {
  let component: LatestProjectsComponent;
  let fixture: ComponentFixture<LatestProjectsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LatestProjectsComponent],
      imports: TESTING_IMPORTS,
      providers: TESTING_PROVIDERS
    }).compileComponents();

    fixture = TestBed.createComponent(LatestProjectsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render content', () => {
    expect((fixture.nativeElement as HTMLElement).children.length).toBeGreaterThan(0);
  });
});
