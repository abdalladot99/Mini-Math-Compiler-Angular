import { ChangeDetectionStrategy, Component } from '@angular/core';
import { compileAdvanced, type AdvancedCompilationResult } from './compiler/advanced-compiler';
import { formatTacInstruction, type OptimizationOptions, type TacInstruction } from './compiler/intermediate';
import { executeMachineCode, formatMachineLine, type MachineExecution, type MachineInstruction, type MachineSnapshot } from './compiler/simple-computer';
import type { ASTNode, CompilerError, Token } from './compiler/types';

type StageKey = 'lexical' | 'syntax' | 'semantic' | 'intermediate' | 'optimization' | 'target';

interface StageInfo {
  id: StageKey;
  number: string;
  title: string;
  subtitle: string;
}

interface CodeSample {
  id: string;
  title: string;
  description: string;
  code: string;
}

@Component({
  selector: 'mmc-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppComponent {
  readonly stages: StageInfo[] = [
    { id: 'lexical', number: '01', title: 'Lexical', subtitle: 'التحليل المعجمي' },
    { id: 'syntax', number: '02', title: 'Syntax', subtitle: 'التحليل النحوي' },
    { id: 'semantic', number: '03', title: 'Semantic', subtitle: 'التحليل الدلالي' },
    { id: 'intermediate', number: '04', title: 'TAC', subtitle: 'الكود الوسيط' },
    { id: 'optimization', number: '05', title: 'Optimize', subtitle: 'تحسين الكود' },
    { id: 'target', number: '06', title: 'Target Code', subtitle: 'كود الآلة' },
  ];

  readonly samples: CodeSample[] = [
    {
      id: 'basic',
      title: 'تجربة كاملة',
      description: 'تجربة تمرّ على المراحل الست، مع عملية ثابتة وسطر غير مستخدم لتوضيح التحسين.',
      code: '# Calculate the final total\nprice = 12\ntax = 3\ndiscount = 2 * 3\nsubtotal = price + tax + discount\ntotal = subtotal - 4\nunused = 99\n',
    },
    {
      id: 'precedence',
      title: 'أولوية العمليات',
      description: 'قارن بين التعبير الذي يستخدم الأقواس والتعبير الذي لا يستخدمها.',
      code: 'first = 2 + 3 * 4\nsecond = (2 + 3) * 4\nresult = first + second\n',
    },
    {
      id: 'undefined',
      title: 'متغير غير معرّف',
      description: 'لاحظ كيف يكتشف المحلل استخدام متغير قبل تعريفه.',
      code: 'total = price + tax\nprice = 100\ntax = 15\n',
    },
    {
      id: 'type',
      title: 'اختلاف نوع البيانات',
      description: 'المتغير يبدأ كعدد صحيح ثم تتم محاولة إسناد عدد عشري إليه.',
      code: 'score = 10\nscore = 10.5\nresult = score + 1\n',
    },
    {
      id: 'syntax',
      title: 'خطأ في الكتابة',
      description: 'قوس إغلاق ناقص؛ راجع رسالة الخطأ ومكانه.',
      code: 'result = (8 + 2 * 3\nnext = 7\n',
    },
    {
      id: 'runtime',
      title: 'خطأ أثناء التنفيذ',
      description: 'البرنامج سليم من ناحية التحليل، لكن القسمة على صفر تظهر عند تشغيله.',
      code: 'number = 10\nzero = 0\nresult = number / zero\n',
    },
  ];

  code = this.samples[0].code;
  selectedSample = 'basic';
  selectedStage: StageKey = 'lexical';
  result: AdvancedCompilationResult | null = null;
  selectedToken: Token | null = null;
  isCompiling = false;
  copied = false;
  constantFolding = true;
  deadCodeElimination = true;
  execution: MachineExecution | null = null;
  executionIndex = -1;

  constructor() {
    this.compileProgram();
  }

  get lineNumbers(): number[] {
    return Array.from({ length: Math.max(1, this.code.split('\n').length) }, (_, index) => index + 1);
  }

  get sampleDescription(): string {
    return this.samples.find((sample) => sample.id === this.selectedSample)?.description ?? 'اكتب برنامجك أو اختر مثالًا جاهزًا.';
  }

  get tokenCount(): number {
    return this.result?.tokens.filter((token) => token.type !== 'EOF').length ?? 0;
  }

  get variableCount(): number {
    return this.result?.symbolTable?.size ?? 0;
  }

  get errorCount(): number {
    return this.result?.errors.length ?? 0;
  }

  get currentStageIndex(): number {
    return this.stages.findIndex((stage) => stage.id === this.selectedStage);
  }

  get stageErrors(): CompilerError[] {
    const phase = this.selectedStage === 'lexical' || this.selectedStage === 'syntax' || this.selectedStage === 'semantic'
      ? this.selectedStage
      : null;
    return phase ? (this.result?.errors.filter((error) => error.phase === phase) ?? []) : [];
  }

  get tokens(): Token[] {
    return this.result?.tokens.filter((token) => token.type !== 'EOF') ?? [];
  }

  get tacBeforeText(): string {
    return this.result?.tac.map((instruction) => formatTacInstruction(instruction)).join('\n') || 'No TAC available';
  }

  get tacAfterText(): string {
    return this.result?.optimizedTac.map((instruction) => formatTacInstruction(instruction)).join('\n') || 'No optimized TAC';
  }

  get symbolEntries() {
    return this.result?.symbolTable ? Array.from(this.result.symbolTable.values()) : [];
  }

  get astLines(): string[] {
    return this.result?.ast ? this.formatAst(this.result.ast) : [];
  }

  get annotatedAstLines(): string[] {
    return this.result?.annotatedAst ? this.formatAst(this.result.annotatedAst, true) : [];
  }

  get currentMachineState(): MachineSnapshot {
    const current = this.executionIndex >= 0 ? this.execution?.steps[this.executionIndex] : undefined;
    return current ?? {
      address: -1,
      instruction: 'لم يبدأ التنفيذ بعد',
      accumulator: 0,
      memory: {},
      outputs: [],
      halted: false,
    };
  }

  get machineMemoryEntries(): Array<[string, number]> {
    return Object.entries(this.currentMachineState.memory).sort(([a], [b]) => a.localeCompare(b));
  }

  get executionFinished(): boolean {
    return Boolean(this.execution?.steps.length && this.executionIndex >= this.execution.steps.length - 1);
  }

  get executionError(): string | undefined {
    return this.currentMachineState.error;
  }

  get selectedTraceText(): string {
    if (!this.selectedToken) return 'اضغط على أي Token في المرحلة الأولى لتتبّع ظهوره في باقي المراحل.';
    const token = this.selectedToken;
    if (token.type === 'IDENTIFIER') {
      const entry = this.result?.symbolTable?.get(token.lexeme);
      if (entry) return `المتغير ${token.lexeme} موجود في جدول الرموز، نوعه ${entry.type} ونطاقه ${entry.scope}. ويمكنك متابعة التعليمات التي تتعامل معه في المراحل التالية.`;
      return `الاسم ${token.lexeme} ظهر في السطر ${token.position.line}. راجع رسالة المحلل الدلالي إذا كان غير معرّف.`;
    }
    return `الرمز ${token.lexeme} من النوع ${token.type} ظهر في السطر ${token.position.line}. ستجد أثره في شجرة التعبير أو تعليمات السطر نفسه.`;
  }

  onCodeInput(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    this.code = target.value;
    this.selectedSample = 'custom';
  }

  onSampleChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement)) return;
    const sample = this.samples.find((item) => item.id === target.value);
    if (!sample) return;
    this.selectedSample = sample.id;
    this.code = sample.code;
    this.selectedToken = null;
    this.compileProgram();
  }

  toggleConstantFolding(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.constantFolding = target.checked;
  }

  toggleDeadCodeElimination(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) this.deadCodeElimination = target.checked;
  }

  compileProgram(): void {
    this.isCompiling = true;
    this.selectedToken = null;
    this.execution = null;
    this.executionIndex = -1;
    try {
      const options: OptimizationOptions = {
        constantFolding: this.constantFolding,
        deadCodeElimination: this.deadCodeElimination,
      };
      this.result = compileAdvanced(this.code, options);
    } catch (error) {
      this.result = null;
      console.error('Compiler error:', error);
    } finally {
      this.isCompiling = false;
    }
  }

  selectStage(stage: StageKey): void {
    this.selectedStage = stage;
  }

  previousStage(): void {
    if (this.currentStageIndex > 0) this.selectedStage = this.stages[this.currentStageIndex - 1].id;
  }

  nextStage(): void {
    if (this.currentStageIndex < this.stages.length - 1) this.selectedStage = this.stages[this.currentStageIndex + 1].id;
  }

  selectToken(token: Token): void {
    this.selectedToken = token;
  }

  isSourceLineSelected(line: number): boolean {
    return this.selectedToken?.position.line === line;
  }

  isTacSelected(instruction: TacInstruction): boolean {
    return Boolean(this.selectedToken && instruction.sourceLine === this.selectedToken.position.line);
  }

  isMachineLineSelected(instruction: MachineInstruction): boolean {
    return Boolean(this.selectedToken && instruction.sourceLine === this.selectedToken.position.line);
  }

  isOptimizationSelected(before: string, after: string): boolean {
    return Boolean(this.selectedToken && (before.includes(this.selectedToken.lexeme) || after.includes(this.selectedToken.lexeme)));
  }

  formatTac(instruction: TacInstruction): string {
    return formatTacInstruction(instruction);
  }

  formatMachine(instruction: MachineInstruction): string {
    return formatMachineLine(instruction);
  }

  stepMachine(): void {
    if (!this.result?.machineCode.length) return;
    if (!this.execution) this.execution = executeMachineCode(this.result.machineCode);
    if (this.executionIndex < this.execution.steps.length - 1) this.executionIndex++;
  }

  runMachine(): void {
    if (!this.result?.machineCode.length) return;
    if (!this.execution) this.execution = executeMachineCode(this.result.machineCode);
    this.executionIndex = this.execution.steps.length - 1;
  }

  resetMachine(): void {
    this.execution = null;
    this.executionIndex = -1;
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code);
      this.copied = true;
      setTimeout(() => this.copied = false, 1400);
    } catch {
      this.copied = false;
    }
  }

  restoreExample(): void {
    this.selectedSample = 'basic';
    this.code = this.samples[0].code;
    this.selectedStage = 'lexical';
    this.compileProgram();
  }

  private formatAst(nodes: ASTNode[], includeTypes = false): string[] {
    const lines: string[] = [];
    const visit = (node: ASTNode, depth: number, label?: string): void => {
      const indent = '  '.repeat(depth);
      const prefix = label ? `${label}: ` : '';
      const type = includeTypes && 'resolvedType' in node && node.resolvedType ? `  [${node.resolvedType}]` : '';
      switch (node.kind) {
        case 'Assignment':
          lines.push(`${indent}${prefix}Assignment: ${node.name}`);
          visit(node.value, depth + 1, 'value');
          break;
        case 'BinaryExpr':
          lines.push(`${indent}${prefix}Binary: ${node.operator}${type}`);
          visit(node.left, depth + 1, 'left');
          visit(node.right, depth + 1, 'right');
          break;
        case 'UnaryExpr':
          lines.push(`${indent}${prefix}Unary: ${node.operator}${type}`);
          visit(node.operand, depth + 1, 'operand');
          break;
        case 'Literal':
          lines.push(`${indent}${prefix}Number: ${node.value}${type || `  [${node.dataType}]`}`);
          break;
        case 'Variable':
          lines.push(`${indent}${prefix}Variable: ${node.name}${type}`);
          break;
      }
    };
    nodes.forEach((node) => visit(node, 0));
    return lines;
  }
}
