import { ThemeService } from './../../services/theme.service';
import { Component, DoCheck } from '@angular/core';
import { LATEST_COURSES } from './latest-courses.data';

@Component({
  selector: 'app-latest-courses',
  templateUrl: './latest-courses.component.html',
  styleUrls: ['./latest-courses.component.scss'],
  standalone: false
})
export class LatestCoursesComponent implements DoCheck {
  darkMode = false;

  latesCourses = LATEST_COURSES;

  display = false;
  activeCourse = '';
  activeCourseName = '';

  responsiveOptions;

  constructor(private ThemeService: ThemeService) {
    this.responsiveOptions = this.ThemeService.responsiveOptions;
  }

  ngDoCheck(): void {
    if (this.darkMode != this.ThemeService.darkMode) {
      this.darkMode = this.ThemeService.darkMode;
    }
  }

  openPreview(img: string, name: string) {
    this.display = true;
    this.activeCourse = img;
    this.activeCourseName = name;
  }
}
