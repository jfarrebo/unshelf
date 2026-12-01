import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { PasswordToggle } from '../../core/components/password-toggle/password-toggle';
import { AuthService } from '../../core/services/auth.service';
import { queryParam } from '../../core/utils/query-param';
import { returnUrlParams, safeReturnUrl } from '../../core/utils/return-url';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, PasswordToggle],
  templateUrl: './login.html',
})
export class Login {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Pàgina on tornar després d'iniciar la sessió (?returnUrl=…, p. ex. la fitxa d'un llibre). */
  readonly returnUrl = input('', { transform: queryParam });
  /** Es manté a l'enllaç cap al registre. */
  protected readonly returnParams = computed(() => returnUrlParams(this.returnUrl()));

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  readonly error = signal<string | null>(null);
  readonly loading = signal(false);

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set(null);

    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
      },
      error: (e: HttpErrorResponse) => {
        this.loading.set(false);
        this.error.set(this.messageFor(e));
      },
    });
  }

  showError(field: 'email' | 'password'): boolean {
    const control = this.form.controls[field];
    return control.invalid && control.touched;
  }

  private messageFor(e: HttpErrorResponse): string {
    switch (e.status) {
      case 422:
        return 'El correu o la contrasenya no són correctes.';
      case 403:
        return e.error?.message ?? 'Aquest compte està bloquejat.';
      case 429:
        return "Massa intents. Torna-ho a provar d'aquí a un minut.";
      default:
        return "No s'ha pogut iniciar la sessió. Torna-ho a provar més tard.";
    }
  }
}
