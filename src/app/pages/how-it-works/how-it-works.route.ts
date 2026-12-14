import { Route } from '@angular/router';

export const HOW_IT_WORKS_ROUTE: Route = {
  path: 'how-it-works',
  loadComponent: () => import('./how-it-works.component').then((m) => m.HowItWorksPageComponent),
  data: {
    seoKey: 'howItWorks',
    hideNavbar: true
  }
};
