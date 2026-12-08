import { Inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { ThemeService } from './../../services/theme.service';
import { PrimeIcons } from 'primeng/api';
import { Component, DoCheck } from '@angular/core';

@Component({
  selector: 'app-latest-projects',
  templateUrl: './latest-projects.component.html',
  styleUrls: ['./latest-projects.component.scss'],
  standalone: false
})
export class LatestProjectsComponent implements DoCheck {
  darkMode = false;
  lang = 'en';
  // Last Work
  lastProjects = [
    {
      name: 'Finanzas con AI',
      icon: PrimeIcons.MONEY_BILL,
      img: 'calculadora-financiera.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://cuotas-tc.netlify.app/',
      title: 'WebApp Angular18 + AI + PrimeNg + TailwindCSS'
    },
    {
      name: 'LAES',
      icon: PrimeIcons.GLOBE,
      img: 'laes-website.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://laes.netlify.app',
      title: 'WebApp Angular18 + TailwindCSS + NgRx'
    },
    {
      name: 'Consentimiento Informado',
      icon: PrimeIcons.GLOBE,
      img: 'consentimiento-informado.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://consentimientoinformado.com.co',
      title: 'WebApp Angular18 + PrimeNg18 + Firebase'
    },
    {
      name: 'AidPass',
      icon: PrimeIcons.GLOBE,
      img: 'AidPassWeb.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://www.aidpass.com',
      title: 'WebApp Angular + Material Desing'
    },
    {
      name: 'AidPass Alert',
      icon: PrimeIcons.ANDROID,
      img: 'aidPass-alert.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://play.google.com/store/apps/,details?id=com.aidpass.alertapp&pli=1',
      title: 'Mobile APP Flutter'
    },
    {
      name: 'AidPass Alert for Watch',
      icon: PrimeIcons.ANDROID,
      img: 'aidpass_alert_Watch.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://play.google.com/store/apps/,details?id=com.aidpass.alertapp&pli=1',
      title: 'Mobile APP Flutter'
    },
    {
      name: 'First Responder',
      icon: PrimeIcons.APPLE,
      img: 'firstresponder-ios.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://play.google.com/store/apps/,details?id=app.aidpass.firstresponder',
      title: 'Mobile APP Ionic'
    },
    {
      name: 'Rest Api Countries FrontEndM',
      icon: PrimeIcons.GLOBE,
      img: 'fm-task4.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://fm-rest-country-api.netlify.app/home',
      title: 'Angular + primeNG + primeFlex'
    },
    {
      name: 'MultiStep Form FrontEndM',
      icon: PrimeIcons.GLOBE,
      img: 'fm-task3.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://fm-multi-step-form.netlify.app/',
      title: 'Angular + Material + Bootstrap'
    },
    {
      name: 'Notification FrontEndMentor',
      icon: PrimeIcons.GLOBE,
      img: 'fm-task2.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://fm-notifications-page.netlify.app/',
      title: 'Angular + Bootstrap'
    },
    {
      name: 'QR Component FrontEndMentor',
      icon: PrimeIcons.GLOBE,
      img: 'fm-task1.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://fm-qr-code-component-derwing.netlify.app/',
      title: 'Responsive Web HTML + Tailwind'
    },
    {
      name: 'UlaLovers IONIC',
      icon: PrimeIcons.GLOBE,
      img: 'ulalovers.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://ulalovers.com/tabs/hometab',
      title: 'WebApp Ionic + Rest Api'
    },
    {
      name: 'Rómulo Betancourt',
      icon: PrimeIcons.GLOBE,
      img: 'romulobetancourt.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://www.romulobetancourt.edu.ve',
      title: 'Web Wordpress'
    },
    {
      name: 'GiftApp',
      icon: PrimeIcons.GLOBE,
      img: 'gift-app.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://dm-gift-app.netlify.app/',
      title: 'WebApp Angular + Rest Api'
    },
    {
      name: 'Angular Pipes',
      icon: PrimeIcons.GLOBE,
      img: 'angular-pipes.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://angular13-pipes.netlify.app/',
      title: 'WebApp Angular + PrimeNg'
    },
    {
      name: 'Angular Bases',
      icon: PrimeIcons.GLOBE,
      img: 'angular-bases.webp',
      imgWidth: 150,
      imgHeight: 100,
      link: 'https://angular-example.netlify.app/',
      title: 'WebApp Angular'
    }
  ];

  responsiveOptions;

  constructor(
    private ThemeService: ThemeService,
    @Inject(TranslateService) private translate: TranslateService
  ) {
    this.responsiveOptions = this.ThemeService.responsiveOptions;
  }

  ngDoCheck(): void {
    if (this.darkMode != this.ThemeService.darkMode) {
      this.darkMode = this.ThemeService.darkMode;
    }

    if (this.lang != this.translate.currentLang) {
      this.lang = this.translate.currentLang;
    }
  }
}
