import { Route } from '@angular/router';

export const CHAT_ROUTE: Route = {
  path: '',
  pathMatch: 'full',
  loadComponent: () => import('./chat-page/chat-page.component').then((m) => m.ChatPageComponent),
  data: {
    seoKey: 'chat',
    hideNavbar: true
  }
};
