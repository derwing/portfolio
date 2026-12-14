export interface CourseItem {
  readonly name: string;
  /** Plataforma o entidad que otorgó el curso. Sin valor si no consta. */
  readonly platform?: string;
  readonly img: string;
  readonly imgWidth: number;
  readonly imgHeight: number;
}

/** Cursos del home (más recientes primero). Fuente única: la usan el carrusel del home y la tarjeta del chat. */
export const LATEST_COURSES: CourseItem[] = [
  {
    name: 'Responsive Web Desing',
    platform: 'freeCodeCamp',
    img: 'fcc-webdesing.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Dart',
    platform: 'Udemy',
    img: 'dart.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Angular 14',
    platform: 'Udemy',
    img: 'angular.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Ionic',
    img: 'ionic-framework.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript',
    img: 'java-script.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Fundamentals',
    platform: 'Grasshopper (Google)',
    img: 'js-fundamentals-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Fundamentals II',
    platform: 'Grasshopper (Google)',
    img: 'js-fundamentals2-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Arrays',
    platform: 'Grasshopper (Google)',
    img: 'js-arrays-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Animations',
    platform: 'Grasshopper (Google)',
    img: 'js-animations-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Programming Logic',
    img: 'programming.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Google Web Development',
    platform: 'Google Activate',
    img: 'GoogleActivateIntroProgramming.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'ESET RA',
    platform: 'ESET',
    img: 'eset-remote-administrator.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'ESET Server Solutions',
    platform: 'ESET',
    img: 'eset-server-solutions.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'ESET Sales SA',
    platform: 'ESET',
    img: 'sales-sa.webp',
    imgWidth: 150,
    imgHeight: 150
  }
];
