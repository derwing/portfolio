import { CommonModule, TitleCasePipe } from '@angular/common';
import { EnvironmentProviders, Provider } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslateLoader, TranslateModule } from '@ngx-translate/core';
import { Observable, of } from 'rxjs';
import { providePrimeNG } from 'primeng/config';
import { PrimengModule } from '../app/primeng.module';

/** Loader que no hace peticiones HTTP: las claves se muestran tal cual. */
export class EmptyTranslateLoader implements TranslateLoader {
  getTranslation(): Observable<Record<string, unknown>> {
    return of({});
  }
}

/** Módulos que necesitan los componentes declarados en PagesModule/SharedModule. */
export const TESTING_IMPORTS = [
  CommonModule,
  RouterTestingModule,
  PrimengModule,
  TranslateModule.forRoot({ loader: { provide: TranslateLoader, useClass: EmptyTranslateLoader } })
];

/** Proveedores globales que AppModule registra en producción. */
export const TESTING_PROVIDERS: (Provider | EnvironmentProviders)[] = [
  TitleCasePipe,
  providePrimeNG(),
  provideNoopAnimations()
];
