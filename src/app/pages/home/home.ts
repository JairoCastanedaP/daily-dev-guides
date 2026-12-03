import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ContentService } from '../../core/content.service';
import { LanguageService } from '../../core/language.service';
import { ProgressService } from '../../core/progress.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
})
export class Home {
  protected readonly content = inject(ContentService);
  protected readonly progress = inject(ProgressService);
  protected readonly i18n = inject(LanguageService);
}
