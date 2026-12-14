import { ThemeService } from './../../services/theme.service';
import { Component, OnInit } from '@angular/core';
import { RECOMMENDATIONS, type Recommendation } from './recomendations.data';

@Component({
  selector: 'app-recomendations',
  templateUrl: './recomendations.component.html',
  styleUrls: ['./recomendations.component.scss'],
  standalone: false
})
export class RecomendationsComponent implements OnInit {
  // Recomendations Section
  recomendationActive = false;
  recomendationName = '';
  recomendationImg = '';
  recomendationReview = '';
  recomendationCompany = '';
  recomendationCompanyLogo = '';
  recomendationLinkedin = '';

  responsiveOptions;

  recomendations: Recommendation[] = [...RECOMMENDATIONS];

  constructor(private ThemeService: ThemeService) {
    this.responsiveOptions = this.ThemeService.responsiveOptions;
  }

  ngOnInit(): void {
    this.recomendations = this.recomendations.sort(() => Math.random() - 0.5);
  }

  openRecomendation(recomendation: {
    img: string;
    name: string;
    review: string;
    company: string;
    companyLogo: string;
    linkedin: string;
  }) {
    this.recomendationImg = recomendation.img;
    this.recomendationName = recomendation.name;
    this.recomendationReview = recomendation.review;
    this.recomendationActive = true;
    this.recomendationCompany = recomendation.company;
    this.recomendationCompanyLogo = recomendation.companyLogo;
    this.recomendationLinkedin = recomendation.linkedin;
  }
}
