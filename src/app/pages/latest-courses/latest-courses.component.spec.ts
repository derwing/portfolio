import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../testing/testing-providers';
import { LatestCoursesComponent } from './latest-courses.component';

describe('LatestCoursesComponent', () => {
  let component: LatestCoursesComponent;
  let fixture: ComponentFixture<LatestCoursesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [LatestCoursesComponent],
      imports: TESTING_IMPORTS,
      providers: TESTING_PROVIDERS
    }).compileComponents();

    fixture = TestBed.createComponent(LatestCoursesComponent);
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
