import { TestBed } from '@angular/core/testing';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(StorageService);
  });

  afterEach(() => localStorage.clear());

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should save, read and remove a value', () => {
    service.saveData('themeMode', 'lara-dark');
    expect(service.getData('themeMode')).toBe('lara-dark');
    service.removeData('themeMode');
    expect(service.getData('themeMode')).toBeNull();
  });
});
