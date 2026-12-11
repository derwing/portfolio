export interface CourseItem {
  readonly name: string;
  readonly img: string;
  readonly imgWidth: number;
  readonly imgHeight: number;
}

/** Cursos del home (más recientes primero). Fuente única: la usan el carrusel del home y la tarjeta del chat. */
export const LATEST_COURSES: CourseItem[] = [
  {
    name: 'Responsive Web Desing',
    img: 'fcc-webdesing.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Dart',
    img: 'dart.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'Angular 14',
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
    img: 'js-fundamentals-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Fundamentals II',
    img: 'js-fundamentals2-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Arrays',
    img: 'js-arrays-grasshopper.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'JavaScript Animations',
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
    img: 'GoogleActivateIntroProgramming.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'ESET RA',
    img: 'eset-remote-administrator.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'ESET Server Solutions',
    img: 'eset-server-solutions.webp',
    imgWidth: 150,
    imgHeight: 150
  },
  {
    name: 'ESET Sales SA',
    img: 'sales-sa.webp',
    imgWidth: 150,
    imgHeight: 150
  }
];
