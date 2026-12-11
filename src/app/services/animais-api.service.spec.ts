import { TestBed } from '@angular/core/testing';

import { AnimaisApiService } from './animais-api.service';

describe('AnimaisApiService', () => {
  let service: AnimaisApiService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AnimaisApiService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
