import { ChangeDetectionStrategy, Component, OnDestroy } from '@angular/core';
import { compile } from './compiler/compiler';
import type { CompilationResult, CompilerPhase } from './compiler/types';
import { ResultPanelComponent } from './components/result-panel/result-panel.component';

interface CodeSample {
  id: string;
  label: string;
  description: string;
  code: string;
}

@Component({
  selector: 'mmc-root',
  standalone: true,
  imports: [ResultPanelComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent implements OnDestroy {
  readonly samples: CodeSample[] = [
    {
      id: 'basic',
      label: 'Basic assignments',
      description: 'Create variables and use them in another expression.',
      code: '# A small program\nx = 42\ny = 3.14\nresult = x + y * 2\n',
    },
    {
      id: 'precedence',
      label: 'Operator precedence',
      description: 'See how multiplication is grouped before addition.',
      code: 'answer = 2 + 3 * 4\nsecond = (2 + 3) * 4\npower = 2 ^ 3 ^ 2\n',
    },
    {
      id: 'types',
      label: 'Type inference',
      description: 'Compare Integer and Float expressions.',
      code: 'whole = 12\nfraction = 2.5\nmixed = whole + fraction\ndivided = 10 / 2\nnegative = -whole\n',
    },
    {
      id: 'undefined',
      label: 'Undefined variable',
      description: 'Find a variable used before it has been defined.',
      code: 'total = price + tax\nprice = 100\ntax = 15\n',
    },
    {
      id: 'syntax',
      label: 'Syntax error',
      description: 'Find a missing closing parenthesis.',
      code: 'result = (8 + 2 * 3\nnext = 7\n',
    },
    {
      id: 'operators',
      label: 'Unary operators & comments',
      description: 'Try positive and negative signs and a comment.',
      code: '# Unary operators\na = -5\nb = +3.5\nc = -(a + b)\n',
    },
  ];

  code = this.samples[0].code;
  result: CompilationResult | null = null;
  selectedPhase: CompilerPhase = 'lexical';
  selectedSample = 'basic';
  isLoading = false;
  isEmptyInput = false;
  copied = false;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.runCompilation();
  }

  get lineNumbers(): number[] {
    return Array.from({ length: Math.max(1, this.code.split('\n').length) }, (_, index) => index + 1);
  }

  get tokenCount(): number {
    return this.result?.tokens.length ?? 0;
  }

  get variableCount(): number {
    return this.result?.symbolTable?.size ?? 0;
  }

  get errorCount(): number {
    return this.result?.errors.length ?? 0;
  }

  get sampleDescription(): string {
    return this.samples.find((sample) => sample.id === this.selectedSample)?.description ?? '';
  }

  onCodeInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    this.code = target.value;
    this.selectedSample = 'custom';
    this.isEmptyInput = !this.code.trim();
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    if (this.isEmptyInput) {
      this.result = null;
      this.isLoading = false;
      return;
    }
    this.isLoading = true;
    this.debounceTimer = setTimeout(() => this.runCompilation(), 300);
  }

  onSampleChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const sample = this.samples.find((item) => item.id === target.value);
    if (!sample) return;
    this.selectedSample = sample.id;
    this.code = sample.code;
    this.runCompilation();
  }

  selectPhase(phase: CompilerPhase): void {
    this.selectedPhase = phase;
  }

  runCompilation(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (!this.code.trim()) {
      this.isEmptyInput = true;
      this.result = null;
      this.isLoading = false;
      return;
    }
    this.isEmptyInput = false;
    this.isLoading = true;
    // Let Angular render the loading state before running the compiler pipeline.
    setTimeout(() => {
      try {
        this.result = compile(this.code);
      } catch (error) {
        this.result = {
          tokens: [],
          ast: null,
          symbolTable: null,
          annotatedAst: null,
          errors: [{
            phase: 'lexical',
            message: error instanceof Error ? error.message : 'Unexpected compiler error',
            position: { line: 1, column: 1 },
          }],
        };
      } finally {
        this.isLoading = false;
      }
    }, 0);
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code);
      this.copied = true;
      if (this.copyTimer) clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => this.copied = false, 1600);
    } catch {
      this.copied = false;
    }
  }

  loadStarterCode(): void {
    this.selectedSample = 'basic';
    this.code = this.samples[0].code;
    this.runCompilation();
  }

  ngOnDestroy(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    if (this.copyTimer) clearTimeout(this.copyTimer);
  }
}
