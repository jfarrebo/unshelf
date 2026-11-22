import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

/**
 * Prova de l'estructura comuna de totes les pàgines (la «closca» de l'aplicació).
 * La capçalera i el peu fan servir el router i AuthService (HttpClient), per això
 * es proporcionen aquí, sense rutes i sense fer peticions reals.
 */
describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  it("crea l'aplicació", () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('mostra la capçalera, el contingut principal i el peu', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;

    expect(page.querySelector('app-header')).not.toBeNull();
    expect(page.querySelector('main#contingut')).not.toBeNull();
    expect(page.querySelector('app-footer')).not.toBeNull();
  });

  it("l'enllaç «Salta al contingut» porta al contingut principal", async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const skipLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.skip-link');

    expect(skipLink?.getAttribute('href')).toBe('#contingut');
  });
});
