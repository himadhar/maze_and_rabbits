import { PROFILE_NAME_MAX, type Profile, type ProfileNameError } from '../../board/profiles';
import { setOverlayVisible } from './overlay';

export interface PlayersViewHandlers {
  validate(name: string, exceptId?: string): ProfileNameError | null;
  pick(id: string): void;
  create(name: string): void;
  rename(id: string, name: string): void;
  remove(id: string): void;
  back(): void;
}

const ERROR_COPY: Record<ProfileNameError, string> = {
  empty: 'Type a name first.',
  'too-long': `Names can be up to ${PROFILE_NAME_MAX} characters.`,
  taken: 'That name is already taken.',
};

export class PlayersView {
  private readonly overlay: HTMLElement | null;
  private readonly list: HTMLElement | null;
  private readonly form: HTMLFormElement | null;
  private readonly newName: HTMLInputElement | null;
  private readonly error: HTMLElement | null;
  private handlers: PlayersViewHandlers | null = null;
  private profiles: readonly Profile[] = [];
  private activeId = '';
  private editingId: string | null = null;
  private confirmingId: string | null = null;

  constructor(root: HTMLElement) {
    this.overlay = root.querySelector('#players-screen');
    this.list = root.querySelector('[data-player-list]');
    this.form = root.querySelector('[data-player-add]');
    this.newName = root.querySelector('[data-player-new-name]');
    this.error = root.querySelector('[data-player-error]');
    this.overlay?.querySelector('[data-players-back]')?.addEventListener('click', () => {
      this.handlers?.back();
    });
    this.form?.addEventListener('submit', (event) => {
      event.preventDefault();
      this.submitNew();
    });
  }

  bind(handlers: PlayersViewHandlers): void {
    this.handlers = handlers;
  }

  show(profiles: readonly Profile[], activeId: string): void {
    this.editingId = null;
    this.confirmingId = null;
    if (this.newName) this.newName.value = '';
    this.showError(null);
    this.update(profiles, activeId);
    setOverlayVisible(this.overlay, true);
  }

  update(profiles: readonly Profile[], activeId: string): void {
    this.profiles = profiles;
    this.activeId = activeId;
    this.render();
  }

  hide(): void {
    setOverlayVisible(this.overlay, false);
  }

  private submitNew(): void {
    const name = this.newName?.value ?? '';
    const error = this.handlers?.validate(name) ?? null;
    this.showError(error);
    if (error) {
      this.newName?.focus();
      return;
    }
    if (this.newName) this.newName.value = '';
    this.handlers?.create(name);
  }

  private showError(error: ProfileNameError | null): void {
    if (!this.error) return;
    this.error.textContent = error ? ERROR_COPY[error] : '';
    this.error.hidden = error === null;
  }

  private render(): void {
    if (!this.list) return;
    this.list.replaceChildren(
      ...this.profiles.map((profile) =>
        profile.id === this.editingId ? this.renderEditRow(profile) : this.renderRow(profile),
      ),
    );
  }

  private renderRow(profile: Profile): HTMLElement {
    const active = profile.id === this.activeId;
    const row = el('li', 'player-row');
    row.dataset.profileId = profile.id;
    row.classList.toggle('is-active', active);

    const pick = el('button', 'player-pick');
    pick.type = 'button';
    pick.dataset.playerPick = '';
    pick.setAttribute('aria-pressed', String(active));
    const name = el('span', 'player-name');
    name.textContent = profile.name;
    pick.append(name);
    if (active) {
      const badge = el('span', 'player-badge');
      badge.textContent = 'PLAYING';
      pick.append(badge);
    }
    pick.addEventListener('click', () => {
      if (!active) this.handlers?.pick(profile.id);
    });

    const rename = iconButton('✎', `Rename ${profile.name}`);
    rename.dataset.playerRename = '';
    rename.addEventListener('click', () => {
      this.editingId = profile.id;
      this.confirmingId = null;
      this.showError(null);
      this.render();
      this.list?.querySelector<HTMLInputElement>('[data-player-edit-name]')?.focus();
    });

    row.append(pick, rename);

    if (this.profiles.length > 1) {
      const confirming = this.confirmingId === profile.id;
      const remove = iconButton(confirming ? 'SURE?' : '✕', `Delete ${profile.name}`);
      remove.dataset.playerDelete = '';
      remove.classList.add('player-delete');
      remove.classList.toggle('is-confirming', confirming);
      if (confirming) remove.setAttribute('aria-label', `Confirm delete ${profile.name}`);
      remove.addEventListener('click', () => {
        if (this.confirmingId === profile.id) {
          this.confirmingId = null;
          this.handlers?.remove(profile.id);
          return;
        }
        this.confirmingId = profile.id;
        this.render();
      });
      row.append(remove);
    }
    return row;
  }

  private renderEditRow(profile: Profile): HTMLElement {
    const row = el('li', 'player-row is-editing');
    row.dataset.profileId = profile.id;
    const form = el('form', 'player-edit');
    form.noValidate = true;
    const input = el('input', 'player-input');
    input.type = 'text';
    input.value = profile.name;
    input.maxLength = PROFILE_NAME_MAX;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.dataset.playerEditName = '';
    input.setAttribute('aria-label', `New name for ${profile.name}`);
    const save = iconButton('SAVE', `Save name for ${profile.name}`);
    save.type = 'submit';
    save.dataset.playerSave = '';
    const cancel = iconButton('✕', 'Cancel rename');
    cancel.addEventListener('click', () => {
      this.editingId = null;
      this.showError(null);
      this.render();
    });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const error = this.handlers?.validate(input.value, profile.id) ?? null;
      this.showError(error);
      if (error) {
        input.focus();
        return;
      }
      this.editingId = null;
      this.handlers?.rename(profile.id, input.value);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        cancel.click();
      }
    });
    form.append(input, save, cancel);
    row.append(form);
    return row;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function iconButton(text: string, label: string): HTMLButtonElement {
  const button = el('button', 'player-icon-btn');
  button.type = 'button';
  button.textContent = text;
  button.setAttribute('aria-label', label);
  return button;
}
