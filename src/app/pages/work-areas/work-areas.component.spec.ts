import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../testing/testing-providers';
import { WorkAreasComponent } from './work-areas.component';

describe('WorkAreasComponent', () => {
  let component: WorkAreasComponent;
  let fixture: ComponentFixture<WorkAreasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [WorkAreasComponent],
      imports: TESTING_IMPORTS,
      providers: TESTING_PROVIDERS
    }).compileComponents();

    fixture = TestBed.createComponent(WorkAreasComponent);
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
