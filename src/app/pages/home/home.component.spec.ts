import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../testing/testing-providers';
import { LatestCoursesComponent } from '../latest-courses/latest-courses.component';
import { LatestProjectsComponent } from '../latest-projects/latest-projects.component';
import { RecomendationsComponent } from '../recomendations/recomendations.component';
import { WorkAreasComponent } from '../work-areas/work-areas.component';
import { WorkExperienceComponent } from '../work-experience/work-experience.component';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [
        HomeComponent,
        WorkAreasComponent,
        WorkExperienceComponent,
        LatestProjectsComponent,
        LatestCoursesComponent,
        RecomendationsComponent
      ],
      imports: TESTING_IMPORTS,
      providers: TESTING_PROVIDERS
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render every home section', () => {
    const el = fixture.nativeElement as HTMLElement;
    [
      'app-work-areas',
      'app-work-experience',
      'app-latest-projects',
      'app-latest-courses',
      'app-recomendations'
    ].forEach((selector) => expect(el.querySelector(selector)).withContext(selector).not.toBeNull());
  });
});
