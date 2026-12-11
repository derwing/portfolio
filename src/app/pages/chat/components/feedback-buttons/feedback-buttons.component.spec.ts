import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TESTING_IMPORTS, TESTING_PROVIDERS } from '../../../../../testing/testing-providers';
import { FeedbackButtonsComponent } from './feedback-buttons.component';

describe('FeedbackButtonsComponent', () => {
  let fixture: ComponentFixture<FeedbackButtonsComponent>;

  const buttons = () =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')) as HTMLButtonElement[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FeedbackButtonsComponent, ...TESTING_IMPORTS],
      providers: TESTING_PROVIDERS
    }).compileComponents();
    fixture = TestBed.createComponent(FeedbackButtonsComponent);
    fixture.detectChanges();
  });

  it('emite el voto y expone aria-label', () => {
    const votes: string[] = [];
    fixture.componentInstance.voted.subscribe((v) => votes.push(v));
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual(['chat.feedback.up', 'chat.feedback.down']);
    buttons()[1].click();
    expect(votes).toEqual(['down']);
  });

  it('se deshabilita tras votar y se habilita si el voto se revierte', () => {
    fixture.componentRef.setInput('vote', 'up');
    fixture.detectChanges();
    expect(buttons().every((b) => b.disabled)).toBeTrue();
    fixture.componentRef.setInput('vote', undefined);
    fixture.detectChanges();
    expect(buttons().every((b) => !b.disabled)).toBeTrue();
  });
});
