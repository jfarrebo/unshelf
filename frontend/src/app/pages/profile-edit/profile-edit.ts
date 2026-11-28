import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PasswordToggle } from '../../core/components/password-toggle/password-toggle';
import { initials } from '../../core/models/labels';
import { AuthService } from '../../core/services/auth.service';

type ProfileField = 'name' | 'email' | 'city' | 'postal_code';
type PasswordField = 'current_password' | 'password' | 'password_confirmation';

/** Mida màxima de la foto (la mateixa que valida l'API). */
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/**
 * Edita el perfil (Figma «Perfil · Edita el perfil»). Ruta /perfil/editar.
 *
 * Tres accions independents, cadascuna amb la seva petició:
 * - la foto (POST /me/avatar): es puja tan bon punt se'n tria una;
 * - les dades (PUT /me): nom, correu, ciutat i codi postal;
 * - la contrasenya (PUT /me/password), en un diàleg.
 * L'usuari es desa al servei de sessió, de manera que la capçalera s'actualitza alhora.
 */
@Component({
  selector: 'app-profile-edit',
  imports: [ReactiveFormsModule, RouterLink, PasswordToggle],
  templateUrl: './profile-edit.html',
  styleUrl: './profile-edit.scss',
})
export class ProfileEdit {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly avatarInput = viewChild<ElementRef<HTMLInputElement>>('avatarInput');
  private readonly passwordDialog = viewChild<ElementRef<HTMLDialogElement>>('passwordDialog');

  protected readonly user = this.auth.user;
  protected readonly userInitials = computed(() => initials(this.user()?.name ?? ''));

  // --- Dades del perfil ---
  protected readonly form = this.fb.nonNullable.group({
    name: [this.user()?.name ?? '', [Validators.required, Validators.maxLength(100)]],
    email: [this.user()?.email ?? '', [Validators.required, Validators.email, Validators.maxLength(255)]],
    city: [this.user()?.city ?? '', [Validators.required, Validators.maxLength(100)]],
    postal_code: [this.user()?.postal_code ?? '', Validators.maxLength(10)],
  });

  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly serverErrors = signal<Partial<Record<ProfileField, string[]>>>({});

  // --- Foto ---
  protected readonly uploading = signal(false);
  protected readonly avatarMessage = signal<string | null>(null);
  protected readonly avatarError = signal<string | null>(null);

  // --- Contrasenya ---
  protected readonly passwordForm = this.fb.nonNullable.group({
    current_password: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(12)]],
    password_confirmation: ['', Validators.required],
  });

  protected readonly changingPassword = signal(false);
  protected readonly passwordChanged = signal(false);
  protected readonly passwordError = signal<string | null>(null);
  protected readonly passwordServerErrors = signal<Partial<Record<PasswordField, string[]>>>({});

  protected save(): void {
    if (this.saving()) {
      return;
    }
    this.saved.set(false);
    this.error.set(null);
    this.serverErrors.set({});
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.focusAfterRender('form [aria-invalid="true"]');
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.auth.updateProfile({ ...value, postal_code: value.postal_code.trim() || null }).subscribe({
      next: (user) => {
        // Les dades tal com les ha desat l'API (sense espais al voltant)
        this.form.reset({ name: user.name, email: user.email, city: user.city, postal_code: user.postal_code ?? '' });
        this.saving.set(false);
        this.saved.set(true);
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        if (e.status === 422 && e.error?.errors) {
          this.serverErrors.set(e.error.errors);
          this.focusAfterRender('form [aria-invalid="true"]');
        } else {
          this.error.set("No s'han pogut desar els canvis. Torna-ho a provar més tard.");
        }
      },
    });
  }

  protected showError(field: ProfileField): boolean {
    const control = this.form.controls[field];
    return (control.invalid && control.touched) || !!this.serverErrors()[field];
  }

  protected serverError(field: ProfileField): string | null {
    return this.serverErrors()[field]?.[0] ?? null;
  }

  // --- Foto ---

  /** «Canvia la foto» és un botó que obre el selector de fitxers (el camp de fitxer queda amagat). */
  protected chooseAvatar(): void {
    this.avatarInput()?.nativeElement.click();
  }

  protected onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permet tornar a triar el mateix fitxer
    if (!file) {
      return;
    }

    this.avatarMessage.set(null);
    this.avatarError.set(null);
    // Mateixes comprovacions que l'API, per avisar sense esperar la resposta
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      this.avatarError.set('La foto ha de ser JPG o PNG.');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      this.avatarError.set('La foto no pot superar els 5 MB.');
      return;
    }

    this.uploading.set(true);
    this.auth.uploadAvatar(file).subscribe({
      next: () => {
        this.uploading.set(false);
        this.avatarMessage.set("S'ha canviat la foto del perfil.");
      },
      error: (e: HttpErrorResponse) => {
        this.uploading.set(false);
        this.avatarError.set(
          e.status === 422
            ? (e.error?.errors?.avatar?.[0] ?? 'La foto no és vàlida.')
            : "No s'ha pogut pujar la foto. Torna-ho a provar més tard.",
        );
      },
    });
  }

  // --- Contrasenya ---

  protected openPassword(): void {
    this.passwordForm.reset();
    this.passwordError.set(null);
    this.passwordServerErrors.set({});
    this.passwordChanged.set(false);
    this.passwordDialog()?.nativeElement.showModal();
  }

  protected closePassword(): void {
    this.passwordDialog()?.nativeElement.close();
  }

  protected changePassword(): void {
    if (this.changingPassword()) {
      return;
    }
    this.passwordError.set(null);
    this.passwordServerErrors.set({});
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid || this.passwordsDiffer()) {
      this.focusAfterRender('dialog [aria-invalid="true"]');
      return;
    }

    this.changingPassword.set(true);
    this.auth.changePassword(this.passwordForm.getRawValue()).subscribe({
      next: () => {
        this.changingPassword.set(false);
        this.closePassword();
        this.passwordChanged.set(true);
        this.focusAfterRender('#password-changed');
      },
      error: (e: HttpErrorResponse) => {
        this.changingPassword.set(false);
        if (e.status === 422 && e.error?.errors) {
          this.passwordServerErrors.set(e.error.errors);
          this.focusAfterRender('dialog [aria-invalid="true"]');
        } else if (e.status === 429) {
          this.passwordError.set("Massa intents. Torna-ho a provar d'aquí a un minut.");
        } else {
          this.passwordError.set("No s'ha pogut canviar la contrasenya. Torna-ho a provar més tard.");
        }
      },
    });
  }

  /** La confirmació no coincideix (es comprova aquí per avisar abans d'enviar). */
  protected passwordsDiffer(): boolean {
    const { password, password_confirmation } = this.passwordForm.getRawValue();
    return password_confirmation !== '' && password !== password_confirmation;
  }

  protected showPasswordError(field: PasswordField): boolean {
    const control = this.passwordForm.controls[field];
    const mismatch = field === 'password_confirmation' && control.touched && this.passwordsDiffer();
    return (control.invalid && control.touched) || mismatch || !!this.passwordServerErrors()[field];
  }

  protected passwordServerError(field: PasswordField): string | null {
    return this.passwordServerErrors()[field]?.[0] ?? null;
  }

  private focusAfterRender(selector: string): void {
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
